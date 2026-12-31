#include "World/OCExplorationSaveSubsystem.h"

#include "Kismet/GameplayStatics.h"
#include "World/OCExplorationSaveGame.h"

void UOCExplorationSaveSubsystem::Initialize(FSubsystemCollectionBase& Collection)
{
    Super::Initialize(Collection);
    LoadOrCreate();
}

void UOCExplorationSaveSubsystem::Deinitialize()
{
    SaveNow();
    Super::Deinitialize();
}

void UOCExplorationSaveSubsystem::LoadOrCreate()
{
    CurrentSave = nullptr;

    if (UGameplayStatics::DoesSaveGameExist(SlotName, UserIndex))
    {
        CurrentSave = Cast<UOCExplorationSaveGame>(
            UGameplayStatics::LoadGameFromSlot(SlotName, UserIndex));
    }

    if (!IsValid(CurrentSave))
    {
        CurrentSave = Cast<UOCExplorationSaveGame>(
            UGameplayStatics::CreateSaveGameObject(UOCExplorationSaveGame::StaticClass()));
    }

    if (IsValid(CurrentSave))
    {
        if (CurrentSave->SaveVersion < 1)
        {
            CurrentSave->SaveVersion = 1;
        }
        if (CurrentSave->ActiveUniverseSeed == 0)
        {
            CurrentSave->ActiveUniverseSeed = 730201;
        }
    }
}

void UOCExplorationSaveSubsystem::Reload()
{
    LoadOrCreate();
}

bool UOCExplorationSaveSubsystem::SaveNow()
{
    return IsValid(CurrentSave)
        && UGameplayStatics::SaveGameToSlot(CurrentSave, SlotName, UserIndex);
}

bool UOCExplorationSaveSubsystem::MarkDiscovery(const FString& DiscoveryId)
{
    if (!IsValid(CurrentSave) || DiscoveryId.TrimStartAndEnd().IsEmpty()
        || CurrentSave->DiscoveredIds.Contains(DiscoveryId))
    {
        return false;
    }

    CurrentSave->DiscoveredIds.Add(DiscoveryId);
    return SaveNow();
}

bool UOCExplorationSaveSubsystem::HasDiscovery(const FString& DiscoveryId) const
{
    return IsValid(CurrentSave) && CurrentSave->DiscoveredIds.Contains(DiscoveryId);
}

bool UOCExplorationSaveSubsystem::MarkLeadCompleted(const FString& LeadId)
{
    if (!IsValid(CurrentSave) || LeadId.TrimStartAndEnd().IsEmpty()
        || CurrentSave->CompletedLeadIds.Contains(LeadId))
    {
        return false;
    }

    CurrentSave->CompletedLeadIds.Add(LeadId);
    return SaveNow();
}

bool UOCExplorationSaveSubsystem::IsLeadCompleted(const FString& LeadId) const
{
    return IsValid(CurrentSave) && CurrentSave->CompletedLeadIds.Contains(LeadId);
}

void UOCExplorationSaveSubsystem::AddJournalEntry(const FString& Entry)
{
    if (!IsValid(CurrentSave) || Entry.TrimStartAndEnd().IsEmpty())
    {
        return;
    }

    constexpr int32 MaximumJournalEntries = 1200;
    if (CurrentSave->JournalEntries.Num() >= MaximumJournalEntries)
    {
        CurrentSave->JournalEntries.RemoveAt(0, CurrentSave->JournalEntries.Num() - MaximumJournalEntries + 1);
    }

    CurrentSave->JournalEntries.Add(Entry);
    SaveNow();
}

TArray<FString> UOCExplorationSaveSubsystem::GetJournalEntries() const
{
    return IsValid(CurrentSave) ? CurrentSave->JournalEntries : TArray<FString>();
}

TArray<FString> UOCExplorationSaveSubsystem::GetDiscoveredIds() const
{
    return IsValid(CurrentSave) ? CurrentSave->DiscoveredIds : TArray<FString>();
}

TArray<FString> UOCExplorationSaveSubsystem::GetCompletedLeadIds() const
{
    return IsValid(CurrentSave) ? CurrentSave->CompletedLeadIds : TArray<FString>();
}

int32 UOCExplorationSaveSubsystem::GetLeadBatchIndex(const FString& RegionId) const
{
    if (!IsValid(CurrentSave)) return 0;
    const int32* Found = CurrentSave->LeadBatchIndices.Find(RegionId);
    return Found ? FMath::Max(*Found, 0) : 0;
}

void UOCExplorationSaveSubsystem::AdvanceLeadBatch(const FString& RegionId)
{
    if (!IsValid(CurrentSave) || RegionId.TrimStartAndEnd().IsEmpty()) return;
    int32& BatchIndex = CurrentSave->LeadBatchIndices.FindOrAdd(RegionId);
    if (BatchIndex < MAX_int32) ++BatchIndex;
    SaveNow();
}

void UOCExplorationSaveSubsystem::SetActiveUniverseSeed(int32 NewSeed)
{
    if (!IsValid(CurrentSave) || CurrentSave->ActiveUniverseSeed == NewSeed)
    {
        return;
    }

    CurrentSave->ActiveUniverseSeed = NewSeed;
    SaveNow();
}

int32 UOCExplorationSaveSubsystem::GetActiveUniverseSeed() const
{
    return IsValid(CurrentSave) ? CurrentSave->ActiveUniverseSeed : 730201;
}

void UOCExplorationSaveSubsystem::SavePlayerTransform(const FTransform& Transform)
{
    if (!IsValid(CurrentSave) || !Transform.IsValid())
    {
        return;
    }

    CurrentSave->PlayerTransform = Transform;
    CurrentSave->bHasPlayerTransform = true;
}

bool UOCExplorationSaveSubsystem::TryGetSavedPlayerTransform(FTransform& OutTransform) const
{
    if (!IsValid(CurrentSave) || !CurrentSave->bHasPlayerTransform)
    {
        return false;
    }

    OutTransform = CurrentSave->PlayerTransform;
    return true;
}
