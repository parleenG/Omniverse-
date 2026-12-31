#include "World/OCNarrativeDirector.h"

#include "Engine/GameInstance.h"
#include "Engine/World.h"
#include "World/OCExplorationSaveSubsystem.h"

namespace
{
    struct FOCLeadTemplate
    {
        const TCHAR* Title;
        const TCHAR* Description;
        FName Biome;
    };

    const TArray<FOCLeadTemplate>& GetLeadTemplates()
    {
        static const TArray<FOCLeadTemplate> Templates =
        {
            { TEXT("The Unsent Letters"), TEXT("Reconstruct a route from weatherproof message capsules and preserve the stories they connect."), FName(TEXT("Coastal")) },
            { TEXT("A River Changes Its Name"), TEXT("Compare old watercourse records with the living river and document how its route has changed."), FName(TEXT("Wetland")) },
            { TEXT("The Night Garden"), TEXT("Observe a rare bloom after dusk and record how local pollinators move between habitats."), FName(TEXT("Forest")) },
            { TEXT("The Clock Without Hands"), TEXT("Study a public sundial whose moving shadow reveals an overlooked observatory alignment."), FName(TEXT("Urban")) },
            { TEXT("Footprints in the Snow"), TEXT("Follow a seasonal migration route and document the natural corridor connecting distant valleys."), FName(TEXT("Alpine")) },
            { TEXT("The Borrowed Constellation"), TEXT("Compare sky observations from separated locations to trace an unusual repeating signal."), FName(TEXT("Alpine")) },
            { TEXT("A Place for the Rain"), TEXT("Map an old rain-capture network and identify how its water can support a recovering landscape."), FName(TEXT("Desert")) },
            { TEXT("The Last Recorded Song"), TEXT("Use safe acoustic observations across a canyon to locate a forgotten community archive."), FName(TEXT("Mountain")) },
            { TEXT("The Living Archive"), TEXT("Connect a newly discovered surface signal to older records without assuming a single explanation."), FName(TEXT("Any")) },
            { TEXT("The Far Shore"), TEXT("Survey a newly charted coastline and record the ecological patterns that link its coves."), FName(TEXT("Ocean")) }
        };
        return Templates;
    }
}

TArray<FOCExpeditionLead> UOCNarrativeDirector::GenerateLeadBatch(
    FIntPoint RegionCoordinate,
    int32 BatchIndex,
    int32 Count) const
{
    TArray<FOCExpeditionLead> Result;
    const int32 SafeBatch = FMath::Max(BatchIndex, 0);
    const int32 SafeCount = FMath::Clamp(Count, 1, 8);
    const TArray<FOCLeadTemplate>& Templates = GetLeadTemplates();

    int32 UniverseSeed = 730201;
    if (UWorld* World = GetWorld())
    {
        if (UGameInstance* GameInstance = World->GetGameInstance())
        {
            if (UOCExplorationSaveSubsystem* Save = GameInstance->GetSubsystem<UOCExplorationSaveSubsystem>())
            {
                UniverseSeed = Save->GetActiveUniverseSeed();
            }
        }
    }

    const uint32 RegionHash = HashCombine(
        GetTypeHash(RegionCoordinate.X),
        GetTypeHash(RegionCoordinate.Y));
    const uint32 BatchHash = static_cast<uint32>(SafeBatch) * 7919u;
    const int32 Seed = static_cast<int32>(RegionHash ^ static_cast<uint32>(UniverseSeed) ^ BatchHash);
    FRandomStream Random(Seed);
    TArray<int32> TemplateOrder;
    for (int32 TemplateIndex = 0; TemplateIndex < Templates.Num(); ++TemplateIndex)
    {
        TemplateOrder.Add(TemplateIndex);
    }
    for (int32 Index = 0; Index < TemplateOrder.Num(); ++Index)
    {
        const int32 SwapIndex = Random.RandRange(Index, TemplateOrder.Num() - 1);
        TemplateOrder.Swap(Index, SwapIndex);
    }
    const int32 SequenceBase = FMath::Min(SafeBatch, (MAX_int32 - 7) / 8) * 8;

    Result.Reserve(SafeCount);
    for (int32 Index = 0; Index < SafeCount; ++Index)
    {
        const int32 TemplateIndex = TemplateOrder[Index];
        const FOCLeadTemplate& Template = Templates[TemplateIndex];

        FOCExpeditionLead Lead;
        Lead.Id = FString::Printf(
            TEXT("lead:%d:%d:%d:%d:%d"),
            UniverseSeed, RegionCoordinate.X, RegionCoordinate.Y, SafeBatch, Index);
        Lead.Title = FText::FromString(Template.Title);
        Lead.Description = FText::FromString(Template.Description);
        Lead.Biome = Template.Biome;
        Lead.RegionCoordinate = RegionCoordinate;
        Lead.ProceduralSeed = Random.RandRange(1, MAX_int32);
        Lead.SequenceNumber = SequenceBase + Index;
        if (Index > 0)
        {
            const FString PreviousLeadId = FString::Printf(
                TEXT("lead:%d:%d:%d:%d:%d"),
                UniverseSeed, RegionCoordinate.X, RegionCoordinate.Y, SafeBatch, Index - 1);
            Lead.PrerequisiteIds.Add(PreviousLeadId);
            Lead.bAvailable = IsLeadCompleted(PreviousLeadId);
        }
        Lead.LocalPosition = FVector(
            Random.FRandRange(-7500.0f, 7500.0f),
            Random.FRandRange(-7500.0f, 7500.0f),
            0.0f);
        Lead.bCompleted = IsLeadCompleted(Lead.Id);
        Result.Add(Lead);
    }
    return Result;
}

TArray<FOCExpeditionLead> UOCNarrativeDirector::GenerateNextLeadBatch(
    FIntPoint RegionCoordinate,
    int32 Count)
{
    UWorld* CurrentWorld = GetWorld();
    UGameInstance* CurrentGameInstance = CurrentWorld ? CurrentWorld->GetGameInstance() : nullptr;
    UOCExplorationSaveSubsystem* CurrentSave = CurrentGameInstance
        ? CurrentGameInstance->GetSubsystem<UOCExplorationSaveSubsystem>()
        : nullptr;
    const int32 UniverseSeed = CurrentSave ? CurrentSave->GetActiveUniverseSeed() : 730201;
    const FString RegionId = FString::Printf(
        TEXT("region:%d:%d:%d"), UniverseSeed, RegionCoordinate.X, RegionCoordinate.Y);

    UWorld* World = GetWorld();
    UGameInstance* GameInstance = World ? World->GetGameInstance() : nullptr;
    UOCExplorationSaveSubsystem* Save = GameInstance
        ? GameInstance->GetSubsystem<UOCExplorationSaveSubsystem>()
        : nullptr;

    const int32 BatchIndex = Save ? Save->GetLeadBatchIndex(RegionId) : 0;
    TArray<FOCExpeditionLead> Leads = GenerateLeadBatch(RegionCoordinate, BatchIndex, Count);

    const bool bBatchCompleted = Leads.Num() > 0
        && Leads.ContainsByPredicate([](const FOCExpeditionLead& Lead) { return !Lead.bCompleted; }) == false;

    if (bBatchCompleted && Save)
    {
        Save->AdvanceLeadBatch(RegionId);
        return GenerateLeadBatch(RegionCoordinate, Save->GetLeadBatchIndex(RegionId), Count);
    }

    return Leads;
}

bool UOCNarrativeDirector::CompleteLead(const FString& LeadId, const FText& LeadTitle, const FText& LeadDescription)
{
    if (LeadId.TrimStartAndEnd().IsEmpty())
    {
        return false;
    }

    UWorld* World = GetWorld();
    UGameInstance* GameInstance = World ? World->GetGameInstance() : nullptr;
    UOCExplorationSaveSubsystem* Save = GameInstance
        ? GameInstance->GetSubsystem<UOCExplorationSaveSubsystem>()
        : nullptr;
    if (!Save || !Save->MarkLeadCompleted(LeadId))
    {
        return false;
    }

    const FString JournalEntry = LeadDescription.IsEmpty()
        ? FString::Printf(TEXT("Expedition completed: %s"), *LeadTitle.ToString())
        : FString::Printf(TEXT("Expedition completed: %s — %s"), *LeadTitle.ToString(), *LeadDescription.ToString());
    Save->AddJournalEntry(JournalEntry);
    return true;
}

bool UOCNarrativeDirector::IsLeadCompleted(const FString& LeadId) const
{
    UWorld* World = GetWorld();
    UGameInstance* GameInstance = World ? World->GetGameInstance() : nullptr;
    UOCExplorationSaveSubsystem* Save = GameInstance
        ? GameInstance->GetSubsystem<UOCExplorationSaveSubsystem>()
        : nullptr;
    return Save && Save->IsLeadCompleted(LeadId);
}

int32 UOCNarrativeDirector::GetCompletedLeadCount() const
{
    UWorld* World = GetWorld();
    UGameInstance* GameInstance = World ? World->GetGameInstance() : nullptr;
    UOCExplorationSaveSubsystem* Save = GameInstance
        ? GameInstance->GetSubsystem<UOCExplorationSaveSubsystem>()
        : nullptr;
    return Save ? Save->GetCompletedLeadIds().Num() : 0;
}
