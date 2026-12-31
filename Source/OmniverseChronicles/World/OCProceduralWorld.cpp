#include "World/OCProceduralWorld.h"

#include "KismetProceduralMeshLibrary.h"
#include "ProceduralMeshComponent.h"

AOCProceduralWorld::AOCProceduralWorld()
{
    PrimaryActorTick.bCanEverTick = false;
    TerrainMesh = CreateDefaultSubobject<UProceduralMeshComponent>(TEXT("TerrainMesh"));
    SetRootComponent(TerrainMesh);
    TerrainMesh->bUseAsyncCooking = true;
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
    TArray<FVector> Vertices;
    TArray<int32> Triangles;
    TArray<FVector2D> UVs;
    TArray<FVector> Normals;
    TArray<FProcMeshTangent> Tangents;
    TArray<FColor> Colors;

    Vertices.Reserve(VerticesPerSide * VerticesPerSide);
    UVs.Reserve(VerticesPerSide * VerticesPerSide);
    Colors.Reserve(VerticesPerSide * VerticesPerSide);
    Triangles.Reserve(Side * Side * 6);

    const float HalfExtent = Side * GridSpacing * 0.5f;
    for (int32 Y = 0; Y <= Side; ++Y)
    {
        for (int32 X = 0; X <= Side; ++X)
        {
            const float WorldX = X * GridSpacing - HalfExtent;
            const float WorldY = Y * GridSpacing - HalfExtent;
            const float Broad = FMath::PerlinNoise2D(FVector2D(WorldX * 0.00065f + WorldSeed, WorldY * 0.00065f)) * 0.62f;
            const float Detail = FMath::PerlinNoise2D(FVector2D(WorldX * 0.0021f, WorldY * 0.0021f + WorldSeed)) * 0.22f;
            const float Ridge = FMath::Abs(FMath::PerlinNoise2D(FVector2D(WorldX * 0.0009f, WorldY * 0.0009f))) * 0.16f;
            const float Height = (Broad + Detail + Ridge) * HeightAmplitude;

            Vertices.Add(FVector(WorldX, WorldY, Height));
            UVs.Add(FVector2D(static_cast<float>(X) / Side, static_cast<float>(Y) / Side) * 16.0f);

            const float Elevation = FMath::Clamp((Height / FMath::Max(HeightAmplitude, 1.0f) + 0.25f) * 255.0f, 0.0f, 255.0f);
            Colors.Add(FColor(
                static_cast<uint8>(FMath::Lerp(48.0f, 176.0f, Elevation / 255.0f)),
                static_cast<uint8>(FMath::Lerp(76.0f, 154.0f, Elevation / 255.0f)),
                static_cast<uint8>(FMath::Lerp(45.0f, 132.0f, Elevation / 255.0f)),
                255));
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
            Triangles.Append({A, C, B, B, C, D});
        }
    }

    UKismetProceduralMeshLibrary::CalculateTangentsForMesh(Vertices, Triangles, UVs, Normals, Tangents);
    TerrainMesh->ClearAllMeshSections();
    TerrainMesh->CreateMeshSection(0, Vertices, Triangles, Normals, UVs, Colors, Tangents, true);
    TerrainMesh->SetCollisionEnabled(ECollisionEnabled::QueryAndPhysics);
}
