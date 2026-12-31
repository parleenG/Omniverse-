#pragma once

#include "CoreMinimal.h"
#include "GameFramework/SaveGame.h"
#include "OCExplorationSaveGame.generated.h"

UCLASS()
class OMNIVERSECHRONICLES_API UOCExplorationSaveGame : public USaveGame
{
    GENERATED_BODY()

public:
    UPROPERTY(SaveGame, VisibleAnywhere, BlueprintReadOnly, Category="Save")
    int32 SaveVersion = 1;

    UPROPERTY(SaveGame, VisibleAnywhere, BlueprintReadOnly, Category="Universe")
    int32 ActiveUniverseSeed = 730201;

    UPROPERTY(SaveGame, VisibleAnywhere, BlueprintReadOnly, Category="Exploration")
    TArray<FString> DiscoveredIds;

    UPROPERTY(SaveGame, VisibleAnywhere, BlueprintReadOnly, Category="Story")
    TArray<FString> CompletedLeadIds;

    UPROPERTY(SaveGame, VisibleAnywhere, BlueprintReadOnly, Category="Story")
    TMap<FString, int32> LeadBatchIndices;

    UPROPERTY(SaveGame, VisibleAnywhere, BlueprintReadOnly, Category="Journal")
    TArray<FString> JournalEntries;

    UPROPERTY(SaveGame, VisibleAnywhere, BlueprintReadOnly, Category="Player")
    FTransform PlayerTransform = FTransform::Identity;

    UPROPERTY(SaveGame, VisibleAnywhere, BlueprintReadOnly, Category="Player")
    bool bHasPlayerTransform = false;
};
