#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "OCExpeditionBeaconManager.generated.h"

/** Keeps a persistent, repeatable expedition batch represented in the active world. */
UCLASS()
class OMNIVERSECHRONICLES_API AOCExpeditionBeaconManager : public AActor
{
    GENERATED_BODY()

public:
    AOCExpeditionBeaconManager();

    UPROPERTY(EditAnywhere, BlueprintReadWrite, Category="Story|Expeditions", meta=(ClampMin="1", ClampMax="8"))
    int32 LeadsPerBatch = 3;

    UPROPERTY(EditAnywhere, BlueprintReadWrite, Category="Story|Expeditions")
    FIntPoint RegionCoordinate = FIntPoint::ZeroValue;

    UPROPERTY(EditAnywhere, BlueprintReadWrite, Category="Story|Expeditions", meta=(ClampMin="1000.0"))
    float RegionSizeCm = 15000.0f;

protected:
    virtual void BeginPlay() override;
    virtual void Tick(float DeltaSeconds) override;

private:
    TSet<FString> SpawnedLeadIds;
    int32 ActiveBatchSequence = INDEX_NONE;
    void RefreshLeads();
};
