#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "OCPlanetSurfaceStreamer.generated.h"

class UProceduralMeshComponent;
class UHierarchicalInstancedStaticMeshComponent;
class UStaticMesh;
class UMaterialInterface;
class USceneComponent;

/**
 * Runtime planetary terrain streamer for the Unreal target.
 * Chunks are deterministic and created only around the active player.
 */
UCLASS()
class OMNIVERSECHRONICLES_API AOCPlanetSurfaceStreamer : public AActor
{
    GENERATED_BODY()

public:
    AOCPlanetSurfaceStreamer();

    UPROPERTY(EditAnywhere, BlueprintReadWrite, Category="Planet|Streaming", meta=(ClampMin="1", ClampMax="4"))
    int32 ChunkRadius = 1;

    UPROPERTY(EditAnywhere, BlueprintReadWrite, Category="Planet|Streaming", meta=(ClampMin="1000.0", ClampMax="100000.0"))
    float ChunkSize = 10000.0f;

    UPROPERTY(EditAnywhere, BlueprintReadWrite, Category="Planet|Streaming", meta=(ClampMin="8", ClampMax="64"))
    int32 QuadsPerChunk = 32;

    UPROPERTY(EditAnywhere, BlueprintReadWrite, Category="Planet|Terrain")
    int32 WorldSeed = 1847;

    UPROPERTY(EditAnywhere, BlueprintReadWrite, Category="Planet|Terrain", meta=(ClampMin="100.0", ClampMax="100000.0"))
    float HeightAmplitude = 1800.0f;

    UPROPERTY(EditAnywhere, BlueprintReadWrite, Category="Planet|Terrain")
    TObjectPtr<UMaterialInterface> TerrainMaterial;

    UPROPERTY(EditAnywhere, BlueprintReadWrite, Category="Planet|Foliage")
    TArray<TObjectPtr<UStaticMesh>> TreeMeshes;

    UPROPERTY(EditAnywhere, BlueprintReadWrite, Category="Planet|Foliage")
    TArray<TObjectPtr<UStaticMesh>> RockMeshes;

    UPROPERTY(EditAnywhere, BlueprintReadWrite, Category="Planet|Foliage")
    TArray<TObjectPtr<UStaticMesh>> GroundCoverMeshes;

    UPROPERTY(EditAnywhere, BlueprintReadWrite, Category="Planet|Foliage", meta=(ClampMin="0", ClampMax="24"))
    int32 TreesPerMeshPerChunk = 5;

    UPROPERTY(EditAnywhere, BlueprintReadWrite, Category="Planet|Foliage", meta=(ClampMin="0", ClampMax="32"))
    int32 RocksPerMeshPerChunk = 7;

    UPROPERTY(EditAnywhere, BlueprintReadWrite, Category="Planet|Foliage", meta=(ClampMin="0", ClampMax="96"))
    int32 GroundCoverPerMeshPerChunk = 20;

    UPROPERTY(EditAnywhere, BlueprintReadWrite, Category="Planet|Streaming")
    bool bGenerateCollision = true;

    UPROPERTY(EditAnywhere, BlueprintReadWrite, Category="Planet|Foliage")
    bool bFoliageCollision = false;

    UFUNCTION(BlueprintCallable, Category="Planet|Streaming")
    void UpdateChunks();

    UFUNCTION(BlueprintPure, Category="Planet|Streaming")
    int32 GetLoadedChunkCount() const { return ActiveChunks.Num(); }

protected:
    virtual void BeginPlay() override;
    virtual void Tick(float DeltaSeconds) override;

private:
    UPROPERTY(VisibleAnywhere, Category="Planet")
    TObjectPtr<USceneComponent> SceneRoot;

    UPROPERTY(Transient)
    TMap<FIntPoint, TObjectPtr<UProceduralMeshComponent>> ActiveChunks;

    UPROPERTY(Transient)
    TMap<FIntPoint, TArray<TObjectPtr<UHierarchicalInstancedStaticMeshComponent>>> ActiveFoliageComponents;

    FIntPoint LastCenter = FIntPoint(MAX_int32, MAX_int32);
    TArray<FIntPoint> PendingChunks;

    float SampleHeight(float WorldX, float WorldY) const;
    void BuildChunk(const FIntPoint& Coordinate);
    FColor SampleBiomeColor(float WorldX, float WorldY, float Height) const;
};
