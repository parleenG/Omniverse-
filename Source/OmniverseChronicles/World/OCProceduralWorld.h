#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "OCProceduralWorld.generated.h"

class UProceduralMeshComponent;

/**
 * Runtime-generated, deterministic landscape blockout for the first world slice.
 * Replace/extend with authored Landscape assets once the content pipeline is online.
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

    UPROPERTY(EditAnywhere, BlueprintReadWrite, Category="World|Terrain")
    bool bGenerateOnBeginPlay = true;

    UFUNCTION(BlueprintCallable, Category="World|Terrain")
    void GenerateWorld();

protected:
    virtual void BeginPlay() override;

private:
    UPROPERTY(VisibleAnywhere, Category="World")
    TObjectPtr<UProceduralMeshComponent> TerrainMesh;
};
