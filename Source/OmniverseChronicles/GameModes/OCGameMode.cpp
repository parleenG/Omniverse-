#include "GameModes/OCGameMode.h"

#include "Characters/OCPlayerCharacter.h"
#include "Engine/World.h"
#include "World/OCProceduralWorld.h"
#include "World/OCPlanetSurfaceStreamer.h"
#include "World/OCDiscoveryBeacon.h"
#include "World/OCExpeditionBeaconManager.h"
#include "Kismet/GameplayStatics.h"
#include "World/OCWorldEnvironment.h"
#include "World/OCEarthExperience.h"
#include "World/OCUniverseDirector.h"
#include "World/OCExplorationSaveSubsystem.h"
#include "Engine/GameInstance.h"

AOCGameMode::AOCGameMode()
{
    DefaultPawnClass = AOCPlayerCharacter::StaticClass();
}

void AOCGameMode::BeginPlay()
{
    Super::BeginPlay();

    if (UWorld* World = GetWorld())
    {
        TArray<FOCEarthDiscovery> StartingDiscoveries;
        if (UGameInstance* GameInstance = GetGameInstance())
        {
            if (UOCExplorationSaveSubsystem* Save = GameInstance->GetSubsystem<UOCExplorationSaveSubsystem>())
            {
                if (UOCUniverseDirector* Universe = World->GetSubsystem<UOCUniverseDirector>())
                {
                    Universe->SetUniverseSeed(Save->GetActiveUniverseSeed());
                }
            }
        }

        FActorSpawnParameters SpawnParameters;
        SpawnParameters.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AlwaysSpawn;

        World->SpawnActor<AOCWorldEnvironment>(
            AOCWorldEnvironment::StaticClass(),
            FVector::ZeroVector,
            FRotator::ZeroRotator,
            SpawnParameters);

        if (UOCEarthExperience* EarthExperience = World->GetSubsystem<UOCEarthExperience>())
        {
            StartingDiscoveries = EarthExperience->GenerateRegion(FIntPoint::ZeroValue);
            EarthExperience->GenerateWorldEvent(FIntPoint::ZeroValue, 0);
        }

        if (bUseStreamedPlanetTerrain)
        {
            const FTransform SpawnTransform(FRotator::ZeroRotator, FVector::ZeroVector);
            AOCPlanetSurfaceStreamer* Streamer = World->SpawnActorDeferred<AOCPlanetSurfaceStreamer>(
                AOCPlanetSurfaceStreamer::StaticClass(),
                SpawnTransform,
                this,
                nullptr,
                ESpawnActorCollisionHandlingMethod::AlwaysSpawn);
            if (IsValid(Streamer))
            {
                Streamer->WorldSeed = PlanetStreamSeed;
                UGameplayStatics::FinishSpawningActor(Streamer, SpawnTransform);
            }
        }
        else
        {
            World->SpawnActor<AOCProceduralWorld>(
                AOCProceduralWorld::StaticClass(),
                FVector::ZeroVector,
                FRotator::ZeroRotator,
                SpawnParameters);
        }

        World->SpawnActor<AOCExpeditionBeaconManager>(
            AOCExpeditionBeaconManager::StaticClass(),
            FVector::ZeroVector,
            FRotator::ZeroRotator,
            SpawnParameters);

        for (const FOCEarthDiscovery& Discovery : StartingDiscoveries)
        {
            if (Discovery.bDiscovered) continue;
            const FTransform BeaconTransform(
                FRotator::ZeroRotator,
                FVector(Discovery.LocalPosition.X, Discovery.LocalPosition.Y, 5000.0f));
            if (AOCDiscoveryBeacon* Beacon = World->SpawnActor<AOCDiscoveryBeacon>(
                AOCDiscoveryBeacon::StaticClass(), BeaconTransform, SpawnParameters))
            {
                Beacon->InitializeFromDiscovery(Discovery.Id, FText::FromName(Discovery.Name));
            }
        }
    }
}
