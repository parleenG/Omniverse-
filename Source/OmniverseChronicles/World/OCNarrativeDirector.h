#pragma once

#include "CoreMinimal.h"
#include "Subsystems/WorldSubsystem.h"
#include "OCNarrativeDirector.generated.h"

USTRUCT(BlueprintType)
struct OMNIVERSECHRONICLES_API FOCExpeditionLead
{
    GENERATED_BODY()

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category="Story")
    FString Id;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category="Story")
    FText Title;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category="Story")
    FText Description;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category="Story")
    FName Biome = NAME_None;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category="Story")
    FIntPoint RegionCoordinate = FIntPoint::ZeroValue;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category="Story")
    FVector LocalPosition = FVector::ZeroVector;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category="Story")
    int32 ProceduralSeed = 0;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category="Story")
    int32 SequenceNumber = 0;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category="Story")
    TArray<FString> PrerequisiteIds;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category="Story")
    bool bAvailable = true;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category="Story")
    bool bCompleted = false;
};

/**
 * Deterministic, repeatable expedition lead generator.
 * Batch coordinates and IDs are stable; there is no terminal campaign index.
 */
UCLASS()
class OMNIVERSECHRONICLES_API UOCNarrativeDirector : public UWorldSubsystem
{
    GENERATED_BODY()

public:
    UFUNCTION(BlueprintCallable, Category="Story|Expeditions")
    TArray<FOCExpeditionLead> GenerateLeadBatch(FIntPoint RegionCoordinate, int32 BatchIndex, int32 Count = 3) const;

    UFUNCTION(BlueprintCallable, Category="Story|Expeditions")
    TArray<FOCExpeditionLead> GenerateNextLeadBatch(FIntPoint RegionCoordinate, int32 Count = 3);

    UFUNCTION(BlueprintCallable, Category="Story|Expeditions")
    bool CompleteLead(const FString& LeadId, const FText& LeadTitle, const FText& LeadDescription = FText());

    UFUNCTION(BlueprintPure, Category="Story|Expeditions")
    bool IsLeadCompleted(const FString& LeadId) const;

    UFUNCTION(BlueprintPure, Category="Story|Expeditions")
    int32 GetCompletedLeadCount() const;
};
