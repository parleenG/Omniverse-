#include "World/OCProceduralWorld.h"

#include "KismetProceduralMeshLibrary.h"
#include "ProceduralMeshComponent.h"
#include "Components/HierarchicalInstancedStaticMeshComponent.h"
#include "Engine/StaticMesh.h"
#include "PhysicalMaterials/PhysicalMaterial.h"
#include "Materials/MaterialInterface.h"
#include "UObject/ConstructorHelpers.h"

namespace
{
    FColor BlendTerrainColor(const FColor& A, const FColor& B, float Alpha)
    {
        return FLinearColor::LerpUsingHSV(
            FLinearColor(A), FLinearColor(B), FMath::Clamp(Alpha, 0.0f, 1.0f)).ToFColor(true);
    }

    float SmoothBand(float Value, float Inner, float Outer)
    {
        const float T = FMath::Clamp((Value - Inner) / FMath::Max(Outer - Inner, KINDA_SMALL_NUMBER), 0.0f, 1.0f);
        return T * T * (3.0f - 2.0f * T);
    }
}

AOCProceduralWorld::AOCProceduralWorld()
{
    PrimaryActorTick.bCanEverTick = false;
    TerrainMesh = CreateDefaultSubobject<UProceduralMeshComponent>(TEXT("TerrainMesh"));
    SetRootComponent(TerrainMesh);

    RiverMesh = CreateDefaultSubobject<UProceduralMeshComponent>(TEXT("RiverMesh"));
    RiverMesh->SetupAttachment(TerrainMesh);
    RiverMesh->SetCollisionEnabled(ECollisionEnabled::NoCollision);
    TerrainMesh->bUseAsyncCooking = true;
    TerrainMesh->SetCollisionEnabled(ECollisionEnabled::QueryAndPhysics);

    static ConstructorHelpers::FObjectFinder<UMaterialInterface> TerrainMaterial(TEXT("/Game/Materials/M_TerrainVertexColor.M_TerrainVertexColor"));
    if (TerrainMaterial.Succeeded())
    {
        TerrainMesh->SetMaterial(0, TerrainMaterial.Object);
    }

    TerrainPhysicalMaterial = CreateDefaultSubobject<UPhysicalMaterial>(TEXT("TerrainPhysicalMaterial"));
    TerrainPhysicalMaterial->Friction = 0.92f;
    TerrainPhysicalMaterial->StaticFriction = 0.96f;
    TerrainPhysicalMaterial->Restitution = 0.02f;
    TerrainMesh->SetPhysMaterialOverride(TerrainPhysicalMaterial);

    static ConstructorHelpers::FObjectFinder<UMaterialInterface> RiverMaterial(TEXT("/Game/Materials/M_RiverWater.M_RiverWater"));
    if (RiverMaterial.Succeeded())
    {
        RiverMesh->SetMaterial(0, RiverMaterial.Object);
    }
}

void AOCProceduralWorld::BeginPlay()
{
    Super::BeginPlay();
    if (bGenerateOnBeginPlay)
    {
        GenerateWorld();
    }
}

void AOCProceduralWorld::GenerateWorld()
{
    const int32 Side = FMath::Clamp(QuadsPerSide, 8, 256);
    const int32 VerticesPerSide = Side + 1;
    const float SafeSpacing = FMath::Max(GridSpacing, 100.0f);
    const float SafeAmplitude = FMath::Max(HeightAmplitude, 100.0f);
    const float SafeRiverWidth = FMath::Max(RiverWidth, 100.0f);

    TArray<FVector> Vertices;
    TArray<int32> Triangles;
    TArray<FVector2D> UVs;
    TArray<FVector> Normals;
    TArray<FProcMeshTangent> Tangents;
    TArray<FColor> Colors;
    TArray<float> Heights;

    const int32 VertexCount = VerticesPerSide * VerticesPerSide;
    Vertices.Reserve(VertexCount);
    UVs.Reserve(VertexCount);
    Colors.Reserve(VertexCount);
    Heights.SetNumUninitialized(VertexCount);
    Triangles.Reserve(Side * Side * 6);

    const float HalfExtent = Side * SafeSpacing * 0.5f;
    const float SeedA = static_cast<float>(WorldSeed) * 0.013f;
    const float SeedB = static_cast<float>(WorldSeed) * 0.021f;
    const float RiverPhase = static_cast<float>(WorldSeed % 997) * 0.013f;

    // First pass: large-scale landforms, ridgelines, drainage valleys and fine detail.
    for (int32 Y = 0; Y <= Side; ++Y)
    {
        for (int32 X = 0; X <= Side; ++X)
        {
            const float WorldX = X * SafeSpacing - HalfExtent;
            const float WorldY = Y * SafeSpacing - HalfExtent;
            const FVector2D P(WorldX, WorldY);

            const float Continental = FMath::PerlinNoise2D(P * 0.00016f + FVector2D(SeedA, 17.0f));
            const float MountainNoise = FMath::PerlinNoise2D(P * 0.00062f + FVector2D(31.0f, SeedB));
            const float RidgeNoise = 1.0f - FMath::Abs(MountainNoise);
            const float MountainMask = FMath::Clamp((Continental + 0.15f) * 1.6f, 0.0f, 1.0f);
            const float Detail = FMath::PerlinNoise2D(P * 0.0028f + FVector2D(9.0f, SeedA));
            const float BroadErosion = FMath::PerlinNoise2D(P * 0.0009f + FVector2D(71.0f, SeedB));

            float Height =
                Continental * SafeAmplitude * 0.42f +
                (RidgeNoise - 0.48f) * SafeAmplitude * 1.25f * MountainMask +
                BroadErosion * SafeAmplitude * 0.11f +
                Detail * SafeAmplitude * 0.055f;

            // A deterministic meandering drainage corridor cuts a shallow river valley.
            const float RiverCenter = FMath::Sin(WorldX * 0.00034f + RiverPhase) * 1450.0f
                + FMath::Sin(WorldX * 0.00091f + RiverPhase * 1.7f) * 420.0f;
            const float RiverDistance = FMath::Abs(WorldY - RiverCenter);
            const float RiverMask = 1.0f - SmoothBand(RiverDistance, SafeRiverWidth * 0.55f, SafeRiverWidth * 2.8f);
            const float ChannelProfile = 1.0f - SmoothBand(RiverDistance, 0.0f, SafeRiverWidth);
            Height -= RiverMask * FMath::Max(RiverDepth, 0.0f) * ChannelProfile;

            const int32 Index = Y * VerticesPerSide + X;
            Heights[Index] = Height;
            Vertices.Add(FVector(WorldX, WorldY, Height));
            UVs.Add(FVector2D(static_cast<float>(X) / Side, static_cast<float>(Y) / Side) * 24.0f);
        }
    }

    // Second pass: slope-aware biome palette. A vertex-colour material is still required
    // for these values to become visible in the final rendered surface.
    const FColor DeepForest(24, 62, 43, 255);
    const FColor Grassland(78, 119, 62, 255);
    const FColor DryEarth(154, 132, 87, 255);
    const FColor Rock(105, 103, 98, 255);
    const FColor Snow(224, 231, 231, 255);
    const FColor RiverBank(66, 91, 69, 255);

    for (int32 Y = 0; Y <= Side; ++Y)
    {
        for (int32 X = 0; X <= Side; ++X)
        {
            const int32 Index = Y * VerticesPerSide + X;
            const int32 Left = Y * VerticesPerSide + FMath::Max(X - 1, 0);
            const int32 Right = Y * VerticesPerSide + FMath::Min(X + 1, Side);
            const int32 Down = FMath::Max(Y - 1, 0) * VerticesPerSide + X;
            const int32 Up = FMath::Min(Y + 1, Side) * VerticesPerSide + X;
            const float Dx = (Heights[Right] - Heights[Left]) / (SafeSpacing * (X == 0 || X == Side ? 1.0f : 2.0f));
            const float Dy = (Heights[Up] - Heights[Down]) / (SafeSpacing * (Y == 0 || Y == Side ? 1.0f : 2.0f));
            const float Slope = FMath::RadiansToDegrees(FMath::Atan(FMath::Sqrt(Dx * Dx + Dy * Dy)));
            const float Height = Heights[Index];
            const FVector P(Vertices[Index].X, Vertices[Index].Y, 0.0f);
            const float Moisture = FMath::PerlinNoise2D(FVector2D(P.X, P.Y) * 0.00043f + FVector2D(-SeedA, 83.0f));
            const float RiverCenter = FMath::Sin(P.X * 0.00034f + RiverPhase) * 1450.0f
                + FMath::Sin(P.X * 0.00091f + RiverPhase * 1.7f) * 420.0f;
            const float RiverDistance = FMath::Abs(P.Y - RiverCenter);
            const float RiverInfluence = 1.0f - SmoothBand(RiverDistance, SafeRiverWidth, SafeRiverWidth * 3.5f);

            FColor TerrainColor = BlendTerrainColor(DeepForest, Grassland, (Moisture + 1.0f) * 0.5f);
            TerrainColor = BlendTerrainColor(TerrainColor, RiverBank, RiverInfluence * 0.7f);

            if (Height < -180.0f)
            {
                TerrainColor = BlendTerrainColor(FColor(119, 107, 77), FColor(177, 157, 112), FMath::Clamp((Height + 900.0f) / 720.0f, 0.0f, 1.0f));
            }
            else if (Height < 180.0f)
            {
                const float Dryness = FMath::Clamp((0.15f - Moisture) * 2.0f, 0.0f, 1.0f);
                TerrainColor = BlendTerrainColor(TerrainColor, DryEarth, Dryness);
            }
            else if (Height < SafeAmplitude * 0.52f)
            {
                TerrainColor = BlendTerrainColor(TerrainColor, Rock, FMath::Clamp((Height - 180.0f) / (SafeAmplitude * 0.55f), 0.0f, 0.8f));
            }
            else
            {
                TerrainColor = BlendTerrainColor(Rock, Snow, FMath::Clamp((Height - SafeAmplitude * 0.52f) / (SafeAmplitude * 0.42f), 0.0f, 1.0f));
            }

            // Exposed steep faces trend toward bare rock irrespective of the biome.
            TerrainColor = BlendTerrainColor(TerrainColor, Rock, SmoothBand(Slope, 28.0f, 52.0f) * 0.88f);
            Colors.Add(TerrainColor);
        }
    }

    // Correct upward-facing triangle winding for a Z-up landscape.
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

    UKismetProceduralMeshLibrary::CalculateTangentsForMesh(Vertices, Triangles, UVs, Normals, Tangents);
    TerrainMesh->ClearAllMeshSections();
    TerrainMesh->CreateMeshSection(0, Vertices, Triangles, Normals, UVs, Colors, Tangents, true);
    TerrainMesh->SetCollisionEnabled(ECollisionEnabled::QueryAndPhysics);
    TerrainMesh->SetPhysMaterialOverride(TerrainPhysicalMaterial);

    // Build a deterministic, non-colliding river ribbon inside the carved drainage channel.
    TArray<FVector> RiverVertices;
    TArray<int32> RiverTriangles;
    TArray<FVector2D> RiverUVs;
    TArray<FColor> RiverColors;
    TArray<FVector> RiverNormals;
    TArray<FProcMeshTangent> RiverTangents;

    const int32 RiverSegments = FMath::Max(24, Side / 2);
    const float RiverHalfWidth = SafeRiverWidth * 0.62f;
    RiverVertices.Reserve((RiverSegments + 1) * 2);
    RiverUVs.Reserve((RiverSegments + 1) * 2);
    RiverColors.Reserve((RiverSegments + 1) * 2);
    RiverTriangles.Reserve(RiverSegments * 6);

    for (int32 Segment = 0; Segment <= RiverSegments; ++Segment)
    {
        const float Alpha = static_cast<float>(Segment) / RiverSegments;
        const float WorldX = FMath::Lerp(-HalfExtent, HalfExtent, Alpha);
        const float RiverCenter = FMath::Sin(WorldX * 0.00034f + RiverPhase) * 1450.0f
            + FMath::Sin(WorldX * 0.00091f + RiverPhase * 1.7f) * 420.0f;
        const int32 GridX = FMath::Clamp(FMath::RoundToInt((WorldX + HalfExtent) / SafeSpacing), 0, Side);
        const int32 GridY = FMath::Clamp(FMath::RoundToInt((RiverCenter + HalfExtent) / SafeSpacing), 0, Side);
        const float ChannelFloor = Heights[GridY * VerticesPerSide + GridX];
        const float WaterLevel = ChannelFloor + FMath::Max(RiverDepth, 0.0f) * 0.76f;

        RiverVertices.Add(FVector(WorldX, RiverCenter - RiverHalfWidth, WaterLevel));
        RiverVertices.Add(FVector(WorldX, RiverCenter + RiverHalfWidth, WaterLevel));
        RiverUVs.Add(FVector2D(Alpha * 18.0f, 0.0f));
        RiverUVs.Add(FVector2D(Alpha * 18.0f, 1.0f));
        RiverColors.Add(FColor(108, 166, 171, 180));
        RiverColors.Add(FColor(108, 166, 171, 180));

        if (Segment < RiverSegments)
        {
            const int32 A = Segment * 2;
            const int32 B = A + 1;
            const int32 C = A + 2;
            const int32 D = A + 3;
            RiverTriangles.Append({A, C, B, B, C, D});
        }
    }

    UKismetProceduralMeshLibrary::CalculateTangentsForMesh(
        RiverVertices, RiverTriangles, RiverUVs, RiverNormals, RiverTangents);
    RiverMesh->ClearAllMeshSections();
    RiverMesh->CreateMeshSection(
        0, RiverVertices, RiverTriangles, RiverNormals, RiverUVs,
        RiverColors, RiverTangents, false);
    RiverMesh->SetCollisionEnabled(ECollisionEnabled::NoCollision);

    GenerateFoliage(Heights, Side, SafeSpacing, HalfExtent);
}

void AOCProceduralWorld::GenerateFoliage(
    const TArray<float>& Heights, int32 Side, float SafeSpacing, float HalfExtent)
{
    for (UHierarchicalInstancedStaticMeshComponent* Component : RuntimeFoliageComponents)
    {
        if (IsValid(Component))
        {
            Component->DestroyComponent();
        }
    }
    RuntimeFoliageComponents.Reset();

    const int32 VerticesPerSide = Side + 1;
    const int32 ScatterStep = 5;
    FRandomStream Random(WorldSeed);

    auto ScatterSet = [this, &Heights, Side, VerticesPerSide, SafeSpacing, HalfExtent, &Random](
        const TArray<TObjectPtr<UStaticMesh>>& Meshes,
        int32 GridStep,
        float Chance,
        float MinScale,
        float MaxScale,
        int32 BiomeRule)
    {
        if (Meshes.IsEmpty()) return;

        TArray<UHierarchicalInstancedStaticMeshComponent*> Components;
        Components.Reserve(Meshes.Num());
        for (int32 MeshIndex = 0; MeshIndex < Meshes.Num(); ++MeshIndex)
        {
            UStaticMesh* Mesh = Meshes[MeshIndex];
            if (!IsValid(Mesh)) continue;

            UHierarchicalInstancedStaticMeshComponent* Instances =
                NewObject<UHierarchicalInstancedStaticMeshComponent>(this);
            Instances->SetStaticMesh(Mesh);
            Instances->SetMobility(EComponentMobility::Static);
            Instances->SetCollisionEnabled(ECollisionEnabled::NoCollision);
            Instances->SetCanEverAffectNavigation(false);
            Instances->SetupAttachment(TerrainMesh);
            Instances->RegisterComponent();
            RuntimeFoliageComponents.Add(Instances);
            Components.Add(Instances);
        }
        if (Components.IsEmpty()) return;

        for (int32 Y = 2; Y < Side - 2; Y += GridStep)
        {
            for (int32 X = 2; X < Side - 2; X += GridStep)
            {
                if (Random.FRand() > Chance) continue;

                const int32 Index = Y * VerticesPerSide + X;
                const float Height = Heights[Index];
                const float WorldX = X * SafeSpacing - HalfExtent;
                const float WorldY = Y * SafeSpacing - HalfExtent;
                const int32 Left = Index - 1;
                const int32 Right = Index + 1;
                const int32 Down = Index - VerticesPerSide;
                const int32 Up = Index + VerticesPerSide;
                const float Dx = (Heights[Right] - Heights[Left]) / (2.0f * SafeSpacing);
                const float Dy = (Heights[Up] - Heights[Down]) / (2.0f * SafeSpacing);
                const float Slope = FMath::RadiansToDegrees(FMath::Atan(FMath::Sqrt(Dx * Dx + Dy * Dy)));
                const float Moisture = FMath::PerlinNoise2D(
                    FVector2D(WorldX, WorldY) * 0.00043f
                    + FVector2D(-static_cast<float>(WorldSeed) * 0.013f, 83.0f));

                bool bSuitable = true;
                if (BiomeRule == 0) bSuitable = Slope < 24.0f && Height > -150.0f && Moisture > -0.25f;
                if (BiomeRule == 1) bSuitable = Slope < 32.0f && Height > -350.0f;
                if (BiomeRule == 2) bSuitable = Slope < 18.0f && Height > -200.0f;
                if (BiomeRule == 3) bSuitable = Slope > 20.0f || Height > 900.0f;
                if (!bSuitable) continue;

                const float Yaw = Random.FRandRange(0.0f, 360.0f);
                const float Scale = Random.FRandRange(MinScale, MaxScale);
                const int32 MeshChoice = Random.RandRange(0, Components.Num() - 1);
                const FVector Location(
                    WorldX + Random.FRandRange(-SafeSpacing * 0.35f, SafeSpacing * 0.35f),
                    WorldY + Random.FRandRange(-SafeSpacing * 0.35f, SafeSpacing * 0.35f),
                    Height);
                const FRotator Rotation(0.0f, Yaw, Random.FRandRange(-3.0f, 3.0f));
                Components[MeshChoice]->AddInstance(FTransform(Rotation, Location, FVector(Scale)), false);
            }
        }
    };

    ScatterSet(TreeMeshes, ScatterStep * 2, 0.42f, 0.85f, 1.55f, 0);
    ScatterSet(ShrubMeshes, ScatterStep, 0.18f, 0.65f, 1.25f, 1);
    ScatterSet(GroundCoverMeshes, FMath::Max(2, ScatterStep / 2), 0.32f, 0.45f, 0.95f, 2);
    ScatterSet(RockMeshes, ScatterStep, 0.22f, 0.55f, 1.65f, 3);
}
