#include "World/OCPlanetSurfaceStreamer.h"

#include "Components/SceneComponent.h"
#include "Kismet/ProceduralMeshLibrary.h"
#include "Kismet/GameplayStatics.h"
#include "ProceduralMeshComponent.h"
#include "Components/HierarchicalInstancedStaticMeshComponent.h"
#include "Engine/StaticMesh.h"
#include "Materials/MaterialInterface.h"
#include "GameFramework/Pawn.h"
#include "UObject/ConstructorHelpers.h"

AOCPlanetSurfaceStreamer::AOCPlanetSurfaceStreamer()
{
    PrimaryActorTick.bCanEverTick = true;
    PrimaryActorTick.TickInterval = 0.35f;

    SceneRoot = CreateDefaultSubobject<USceneComponent>(TEXT("SceneRoot"));
    SetRootComponent(SceneRoot);

    static ConstructorHelpers::FObjectFinder<UMaterialInterface> DefaultTerrainMaterial(
        TEXT("/Game/Materials/M_TerrainVertexColor.M_TerrainVertexColor"));
    if (DefaultTerrainMaterial.Succeeded())
    {
        TerrainMaterial = DefaultTerrainMaterial.Object;
    }
}

void AOCPlanetSurfaceStreamer::BeginPlay()
{
    Super::BeginPlay();
    UpdateChunks();
}

void AOCPlanetSurfaceStreamer::Tick(float DeltaSeconds)
{
    Super::Tick(DeltaSeconds);
    UpdateChunks();
}

float AOCPlanetSurfaceStreamer::SampleHeight(float WorldX, float WorldY) const
{
    const float SafeAmplitude = FMath::Max(HeightAmplitude, 100.0f);
    const float SeedA = static_cast<float>(WorldSeed) * 0.013f;
    const float SeedB = static_cast<float>(WorldSeed) * 0.021f;
    const FVector2D P(WorldX, WorldY);

    const float Continental = FMath::PerlinNoise2D(P * 0.00016f + FVector2D(SeedA, 17.0f));
    const float Mountain = FMath::PerlinNoise2D(P * 0.00062f + FVector2D(31.0f, SeedB));
    const float Ridge = 1.0f - FMath::Abs(Mountain);
    const float Detail = FMath::PerlinNoise2D(P * 0.0028f + FVector2D(9.0f, SeedA));
    const float Mask = FMath::Clamp((Continental + 0.15f) * 1.6f, 0.0f, 1.0f);

    return Continental * SafeAmplitude * 0.42f
        + (Ridge - 0.48f) * SafeAmplitude * 1.1f * Mask
        + Detail * SafeAmplitude * 0.055f;
}

FColor AOCPlanetSurfaceStreamer::SampleBiomeColor(float WorldX, float WorldY, float Height) const
{
    const float SafeAmplitude = FMath::Max(HeightAmplitude, 100.0f);
    const float Moisture = FMath::PerlinNoise2D(
        FVector2D(WorldX, WorldY) * 0.00043f
        + FVector2D(-static_cast<float>(WorldSeed) * 0.013f, 83.0f));

    const FColor Grass(72, 112, 68, 255);
    const FColor DryEarth(153, 132, 91, 255);
    const FColor Rock(106, 105, 100, 255);
    const FColor Snow(224, 232, 233, 255);

    FColor Color = FLinearColor::LerpUsingHSV(
        FLinearColor(DryEarth), FLinearColor(Grass), FMath::Clamp((Moisture + 1.0f) * 0.5f, 0.0f, 1.0f)).ToFColor(true);

    if (Height > SafeAmplitude * 0.48f)
    {
        Color = FLinearColor::LerpUsingHSV(
            FLinearColor(Rock), FLinearColor(Snow),
            FMath::Clamp((Height - SafeAmplitude * 0.48f) / FMath::Max(SafeAmplitude * 0.42f, 1.0f), 0.0f, 1.0f)).ToFColor(true);
    }
    else if (Height > SafeAmplitude * 0.22f)
    {
        Color = FLinearColor::LerpUsingHSV(FLinearColor(Color), FLinearColor(Rock), 0.38f).ToFColor(true);
    }
    return Color;
}

void AOCPlanetSurfaceStreamer::BuildChunk(const FIntPoint& Coordinate)
{
    const int32 Side = FMath::Clamp(QuadsPerChunk, 8, 64);
    const int32 VerticesPerSide = Side + 1;
    const float SafeChunkSize = FMath::Max(ChunkSize, 1000.0f);
    const float Spacing = SafeChunkSize / static_cast<float>(Side);
    const float OriginX = static_cast<float>(Coordinate.X) * SafeChunkSize;
    const float OriginY = static_cast<float>(Coordinate.Y) * SafeChunkSize;

    TArray<FVector> Vertices;
    TArray<int32> Triangles;
    TArray<FVector2D> UVs;
    TArray<FColor> Colors;
    TArray<FVector> Normals;
    TArray<FProcMeshTangent> Tangents;

    const int32 VertexCount = VerticesPerSide * VerticesPerSide;
    Vertices.Reserve(VertexCount);
    UVs.Reserve(VertexCount);
    Colors.Reserve(VertexCount);
    Triangles.Reserve(Side * Side * 6);

    for (int32 Y = 0; Y <= Side; ++Y)
    {
        for (int32 X = 0; X <= Side; ++X)
        {
            const float LocalX = X * Spacing;
            const float LocalY = Y * Spacing;
            const float WorldX = OriginX + LocalX;
            const float WorldY = OriginY + LocalY;
            const float Height = SampleHeight(WorldX, WorldY);

            Vertices.Add(FVector(LocalX, LocalY, Height));
            UVs.Add(FVector2D(static_cast<float>(X) / Side, static_cast<float>(Y) / Side) * 18.0f);
            Colors.Add(SampleBiomeColor(WorldX, WorldY, Height));
        }
    }

    for (int32 Y = 0; Y < Side; ++Y)
    {
        for (int32 X = 0; X < Side; ++X)
        {
            const int32 A = Y * VerticesPerSide + X;
            const int32 B = A + 1;
            const int32 C = A + VerticesPerSide;
            const int32 D = C + 1;
            Triangles.Append({A, B, C, B, D, C});
        }
    }

    UKismetProceduralMeshLibrary::CalculateTangentsForMesh(
        Vertices, Triangles, UVs, Normals, Tangents);

    UProceduralMeshComponent* ChunkMesh = NewObject<UProceduralMeshComponent>(this);
    if (!IsValid(ChunkMesh))
    {
        return;
    }

    ChunkMesh->SetupAttachment(SceneRoot);
    ChunkMesh->SetMobility(EComponentMobility::Movable);
    ChunkMesh->bUseAsyncCooking = true;
    ChunkMesh->SetGenerateOverlapEvents(false);
    ChunkMesh->SetCollisionEnabled(bGenerateCollision ? ECollisionEnabled::QueryAndPhysics : ECollisionEnabled::NoCollision);
    ChunkMesh->SetRelativeLocation(FVector(OriginX, OriginY, 0.0f));
    ChunkMesh->RegisterComponent();

    ChunkMesh->CreateMeshSection(
        0, Vertices, Triangles, Normals, UVs, Colors, Tangents, bGenerateCollision);

    if (IsValid(TerrainMaterial))
    {
        ChunkMesh->SetMaterial(0, TerrainMaterial);
    }

    ActiveChunks.Add(Coordinate, ChunkMesh);

    TArray<TObjectPtr<UHierarchicalInstancedStaticMeshComponent>> ChunkFoliage;
    const uint32 ChunkHash = HashCombine(GetTypeHash(Coordinate.X), GetTypeHash(Coordinate.Y));
    FRandomStream Random(static_cast<int32>(ChunkHash ^ static_cast<uint32>(WorldSeed)));

    auto ScatterMeshes = [this, &Coordinate, &Random, SafeChunkSize, OriginX, OriginY, &ChunkFoliage](
        const TArray<TObjectPtr<UStaticMesh>>& Meshes,
        int32 InstancesPerMesh,
        float MinimumScale,
        float MaximumScale,
        float MaximumSlope,
        bool bUseCollision)
    {
        for (UStaticMesh* Mesh : Meshes)
        {
            if (!IsValid(Mesh)) continue;

            UHierarchicalInstancedStaticMeshComponent* Instances =
                NewObject<UHierarchicalInstancedStaticMeshComponent>(this);
            if (!IsValid(Instances)) continue;

            Instances->SetStaticMesh(Mesh);
            Instances->SetupAttachment(SceneRoot);
            Instances->SetMobility(EComponentMobility::Movable);
            Instances->SetCollisionEnabled(bUseCollision ? ECollisionEnabled::QueryAndPhysics : ECollisionEnabled::NoCollision);
            Instances->SetCanEverAffectNavigation(false);
            Instances->RegisterComponent();

            int32 Added = 0;
            int32 Attempts = 0;
            while (Added < InstancesPerMesh && Attempts < InstancesPerMesh * 6)
            {
                ++Attempts;
                const float WorldX = OriginX + Random.FRandRange(0.0f, SafeChunkSize);
                const float WorldY = OriginY + Random.FRandRange(0.0f, SafeChunkSize);
                const float Height = SampleHeight(WorldX, WorldY);
                const float Dx = (SampleHeight(WorldX + 100.0f, WorldY) - SampleHeight(WorldX - 100.0f, WorldY)) / 200.0f;
                const float Dy = (SampleHeight(WorldX, WorldY + 100.0f) - SampleHeight(WorldX, WorldY - 100.0f)) / 200.0f;
                const float Slope = FMath::RadiansToDegrees(FMath::Atan(FMath::Sqrt(Dx * Dx + Dy * Dy)));
                if (Slope > MaximumSlope || Height > HeightAmplitude * 0.72f || Height < -HeightAmplitude * 0.5f)
                {
                    continue;
                }

                const float Scale = Random.FRandRange(MinimumScale, MaximumScale);
                const FTransform InstanceTransform(
                    FRotator(0.0f, Random.FRandRange(0.0f, 360.0f), 0.0f),
                    FVector(WorldX, WorldY, Height),
                    FVector(Scale));
                Instances->AddInstance(InstanceTransform, false);
                ++Added;
            }
            ChunkFoliage.Add(Instances);
        }
    };

    ScatterMeshes(TreeMeshes, TreesPerMeshPerChunk, 0.85f, 1.55f, 28.0f, bFoliageCollision);
    ScatterMeshes(RockMeshes, RocksPerMeshPerChunk, 0.55f, 1.65f, 48.0f, bFoliageCollision);
    ScatterMeshes(GroundCoverMeshes, GroundCoverPerMeshPerChunk, 0.45f, 0.95f, 18.0f, false);
    ActiveFoliageComponents.Add(Coordinate, MoveTemp(ChunkFoliage));
}

void AOCPlanetSurfaceStreamer::UpdateChunks()
{
    const float SafeChunkSize = FMath::Max(ChunkSize, 1000.0f);
    FVector PlayerLocal = FVector::ZeroVector;
    if (APawn* Player = UGameplayStatics::GetPlayerPawn(this, 0))
    {
        PlayerLocal = GetActorTransform().InverseTransformPosition(Player->GetActorLocation());
    }

    const FIntPoint Center(
        FMath::FloorToInt(PlayerLocal.X / SafeChunkSize),
        FMath::FloorToInt(PlayerLocal.Y / SafeChunkSize));

    // Rebuild the desired set only when the player crosses a chunk boundary.
    // Chunk creation itself is budgeted below to avoid a large first-frame hitch.
    if (Center != LastCenter || (ActiveChunks.Num() == 0 && PendingChunks.Num() == 0))
    {
        LastCenter = Center;
        PendingChunks.Reset();

        const int32 Radius = FMath::Clamp(ChunkRadius, 1, 4);
        TSet<FIntPoint> Desired;
        for (int32 X = -Radius; X <= Radius; ++X)
        {
            for (int32 Y = -Radius; Y <= Radius; ++Y)
            {
                const FIntPoint Coordinate(Center.X + X, Center.Y + Y);
                Desired.Add(Coordinate);
                if (!ActiveChunks.Contains(Coordinate))
                {
                    PendingChunks.Add(Coordinate);
                }
            }
        }

        TArray<FIntPoint> StaleChunks;
        for (const TPair<FIntPoint, TObjectPtr<UProceduralMeshComponent>>& Pair : ActiveChunks)
        {
            if (!Desired.Contains(Pair.Key))
            {
                StaleChunks.Add(Pair.Key);
            }
        }

        for (const FIntPoint& Coordinate : StaleChunks)
        {
            if (TObjectPtr<UProceduralMeshComponent>* Found = ActiveChunks.Find(Coordinate))
            {
                if (IsValid(Found->Get()))
                {
                    Found->Get()->DestroyComponent();
                }
            }
            if (TArray<TObjectPtr<UHierarchicalInstancedStaticMeshComponent>>* Foliage = ActiveFoliageComponents.Find(Coordinate))
            {
                for (TObjectPtr<UHierarchicalInstancedStaticMeshComponent>& Component : *Foliage)
                {
                    if (IsValid(Component.Get()))
                    {
                        Component->DestroyComponent();
                    }
                }
            }
            ActiveFoliageComponents.Remove(Coordinate);
            ActiveChunks.Remove(Coordinate);
        }
    }

    // One chunk per streaming tick keeps procedural mesh creation bounded.
    if (PendingChunks.Num() > 0)
    {
        const FIntPoint NextChunk = PendingChunks[0];
        PendingChunks.RemoveAt(0, 1, EAllowShrinking::No);
        if (!ActiveChunks.Contains(NextChunk))
        {
            BuildChunk(NextChunk);
        }
    }
}
