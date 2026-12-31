#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "OCProceduralWorld.generated.h"

class UProceduralMeshComponent;
class UPhysicalMaterial;

/**
 * Deterministic first-pass landscape generator.
 * The mesh is a playable terrain foundation; final photorealism requires authored
 * material assets, foliage assets, lighting and in-engine visual validation.
 */
UCLASS()
class OMNIVERSECHRONICLES_API AOCProceduralWorld : public AActor
{
    GENERATED_BODY()

public:
    AOCProceduralWorld();

    UPROPERTY(EditAnywhere, BlueprintReadWrite, Category="World|Terrain", meta=(ClampMin="8", ClampMax="256"))
    int32 QuadsPerSide = 192;

    UPROPERTY(EditAnywhere, BlueprintReadWrite, Category="World|Terrain", meta=(ClampMin="100.0"))
    float GridSpacing = 100.0f;

    UPROPERTY(EditAnywhere, BlueprintReadWrite, Category="World|Terrain")
    float HeightAmplitude = 1800.0f;

    UPROPERTY(EditAnywhere, BlueprintReadWrite, Category="World|Terrain")
    int32 WorldSeed = 1847;

    UPROPERTY(EditAnywhere, BlueprintReadWrite, Category="World|Terrain", meta=(ClampMin="100.0", ClampMax="1200.0"))
    float RiverWidth = 360.0f;

    UPROPERTY(EditAnywhere, BlueprintReadWrite, Category="World|Terrain", meta=(ClampMin="0.0", ClampMax="1000.0"))
    float RiverDepth = 260.0f;

    UPROPERTY(EditAnywhere, BlueprintReadWrite, Category="World|Terrain")
    bool bGenerateOnBeginPlay = true;

    UFUNCTION(BlueprintCallable, Category="World|Terrain")
    void GenerateWorld();

protected:
    virtual void BeginPlay() override;

private:
    UPROPERTY(VisibleAnywhere, Category="World")
    TObjectPtr<UProceduralMeshComponent> TerrainMesh;

    UPROPERTY(VisibleAnywhere, Category="World|Water")
    TObjectPtr<UProceduralMeshComponent> RiverMesh;

    UPROPERTY(VisibleAnywhere, Category="World|Physics")
    TObjectPtr<UPhysicalMaterial> TerrainPhysicalMaterial;
};
