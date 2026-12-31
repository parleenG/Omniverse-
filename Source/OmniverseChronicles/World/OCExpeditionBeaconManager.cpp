#include "World/OCExpeditionBeaconManager.h"

#include "Engine/World.h"
#include "World/OCDiscoveryBeacon.h"
#include "World/OCNarrativeDirector.h"

AOCExpeditionBeaconManager::AOCExpeditionBeaconManager()
{
    PrimaryActorTick.bCanEverTick = true;
    PrimaryActorTick.TickInterval = 1.0f;
}

void AOCExpeditionBeaconManager::BeginPlay()
{
    Super::BeginPlay();
    RefreshLeads();
}

void AOCExpeditionBeaconManager::Tick(float DeltaSeconds)
{
    Super::Tick(DeltaSeconds);
    RefreshLeads();
}

void AOCExpeditionBeaconManager::RefreshLeads()
{
    UWorld* World = GetWorld();
    UOCNarrativeDirector* Narrative = World ? World->GetSubsystem<UOCNarrativeDirector>() : nullptr;
    if (!World || !Narrative)
    {
        return;
    }

    const TArray<FOCExpeditionLead> Leads = Narrative->GenerateNextLeadBatch(
        RegionCoordinate, FMath::Clamp(LeadsPerBatch, 1, 8));
    if (!Leads.IsEmpty() && ActiveBatchSequence != Leads[0].SequenceNumber - (Leads[0].SequenceNumber % 8))
    {
        ActiveBatchSequence = Leads[0].SequenceNumber - (Leads[0].SequenceNumber % 8);
        SpawnedLeadIds.Reset();
    }

    const FVector RegionOrigin(
        static_cast<double>(RegionCoordinate.X) * RegionSizeCm,
        static_cast<double>(RegionCoordinate.Y) * RegionSizeCm,
        0.0);

    for (const FOCExpeditionLead& Lead : Leads)
    {
        if (Lead.bCompleted || !Lead.bAvailable || SpawnedLeadIds.Contains(Lead.Id))
        {
            continue;
        }

        const FTransform BeaconTransform(
            FRotator::ZeroRotator,
            RegionOrigin + Lead.LocalPosition + FVector(0.0f, 0.0f, 5000.0f));
        FActorSpawnParameters SpawnParameters;
        SpawnParameters.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AlwaysSpawn;

        if (AOCDiscoveryBeacon* Beacon = World->SpawnActor<AOCDiscoveryBeacon>(
            AOCDiscoveryBeacon::StaticClass(), BeaconTransform, SpawnParameters))
        {
            Beacon->InitializeFromDiscovery(Lead.Id, Lead.Title, Lead.Description);
            SpawnedLeadIds.Add(Lead.Id);
        }
    }
}
