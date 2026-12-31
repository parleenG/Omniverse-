#pragma once

#include "CoreMinimal.h"
#include "Subsystems/GameInstanceSubsystem.h"
#include "OCExplorationSaveSubsystem.generated.h"

class UOCExplorationSaveGame;

/**
 * Persistent player, discovery, story-lead and universe state.
 * Uses a single versioned local save slot and saves important changes immediately.
 */
UCLASS()
class OMNIVERSECHRONICLES_API UOCExplorationSaveSubsystem : public UGameInstanceSubsystem
{
    GENERATED_BODY()

public:
    virtual void Initialize(FSubsystemCollectionBase& Collection) override;
    virtual void Deinitialize() override;

    UFUNCTION(BlueprintCallable, Category="Save|Exploration")
    bool MarkDiscovery(const FString& DiscoveryId);

    UFUNCTION(BlueprintPure, Category="Save|Exploration")
    bool HasDiscovery(const FString& DiscoveryId) const;

    UFUNCTION(BlueprintCallable, Category="Save|Story")
    bool MarkLeadCompleted(const FString& LeadId);

    UFUNCTION(BlueprintPure, Category="Save|Story")
    bool IsLeadCompleted(const FString& LeadId) const;

    UFUNCTION(BlueprintCallable, Category="Save|Journal")
    void AddJournalEntry(const FString& Entry);

    UFUNCTION(BlueprintPure, Category="Save|Journal")
    TArray<FString> GetJournalEntries() const;

    UFUNCTION(BlueprintPure, Category="Save|Exploration")
    TArray<FString> GetDiscoveredIds() const;

    UFUNCTION(BlueprintPure, Category="Save|Story")
    TArray<FString> GetCompletedLeadIds() const;

    UFUNCTION(BlueprintPure, Category="Save|Story")
    int32 GetLeadBatchIndex(const FString& RegionId) const;

    UFUNCTION(BlueprintCallable, Category="Save|Story")
    void AdvanceLeadBatch(const FString& RegionId);

    UFUNCTION(BlueprintCallable, Category="Save|Universe")
    void SetActiveUniverseSeed(int32 NewSeed);

    UFUNCTION(BlueprintPure, Category="Save|Universe")
    int32 GetActiveUniverseSeed() const;

    UFUNCTION(BlueprintCallable, Category="Save|Player")
    void SavePlayerTransform(const FTransform& Transform);

    UFUNCTION(BlueprintCallable, Category="Save|Player")
    bool TryGetSavedPlayerTransform(FTransform& OutTransform) const;

    UFUNCTION(BlueprintCallable, Category="Save")
    bool SaveNow();

    UFUNCTION(BlueprintCallable, Category="Save")
    void Reload();

private:
    UPROPERTY(Transient)
    TObjectPtr<UOCExplorationSaveGame> CurrentSave;

    FString SlotName = TEXT("OmniverseChronicles_Main");
    int32 UserIndex = 0;

    void LoadOrCreate();
};
