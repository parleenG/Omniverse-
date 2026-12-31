#include "World/OCProceduralWorld.h"

#include "KismetProceduralMeshLibrary.h"
#include "ProceduralMeshComponent.h"

namespace
{
    FColor BlendTerrainColor(const FColor& A, const FColor& B, float Alpha)
    {
        return FLinearColor::LerpUsingHSV(
            FLinearColor(A), FLinearColor(B), FMath::Clamp(Alpha, 0.0f, 1.0f)).ToFColor(true);
    }
}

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
    const float SafeSpacing = FMath::Max(GridSpacing, 100.0f);
    const float SafeAmplitude = FMath::Max(HeightAmplitude, 100.0f);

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

    const float HalfExtent = Side * SafeSpacing * 0.5f;
    const FColor DeepForest(24, 62, 43, 255);
    const FColor Grassland(78, 119, 62, 255);
    const FColor DryEarth(154, 132, 87, 255);
    const FColor Rock(105, 103, 98, 255);
    const FColor Snow(224, 231, 231, 255);

    for (int32 Y = 0; Y <= Side; ++Y)
    {
        for (int32 X = 0; X <= Side; ++X)
        {
            const float WorldX = X * SafeSpacing - HalfExtent;
            const float WorldY = Y * SafeSpacing - HalfExtent;
            const FVector2D P(WorldX, WorldY);

            const float Continental = FMath::PerlinNoise2D(P * 0.00016f + FVector2D(WorldSeed * 0.013f, 17.0f));
            const float MountainNoise = FMath::PerlinNoise2D(P * 0.00062f + FVector2D(31.0f, WorldSeed * 0.021f));
            const float RidgeNoise = 1.0f - FMath::Abs(MountainNoise);
            const float MountainMask = FMath::Clamp((Continental + 0.15f) * 1.6f, 0.0f, 1.0f);
            const float Detail = FMath::PerlinNoise2D(P * 0.0028f);
            const float Moisture = FMath::PerlinNoise2D(P * 0.00043f + FVector2D(-WorldSeed * 0.017f, 83.0f));

            const float Height =
                Continental * SafeAmplitude * 0.42f +
                (RidgeNoise - 0.48f) * SafeAmplitude * 1.25f * MountainMask +
                Detail * SafeAmplitude * 0.055f;

            Vertices.Add(FVector(WorldX, WorldY, Height));
            UVs.Add(FVector2D(static_cast<float>(X) / Side, static_cast<float>(Y) / Side) * 24.0f);

            FColor TerrainColor = BlendTerrainColor(DeepForest, Grassland, (Moisture + 1.0f) * 0.5f);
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
            Colors.Add(TerrainColor);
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
