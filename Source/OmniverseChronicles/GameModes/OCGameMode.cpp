#include "GameModes/OCGameMode.h"

#include "Characters/OCPlayerCharacter.h"
#include "Engine/World.h"
#include "World/OCProceduralWorld.h"
#include "World/OCPlanetSurfaceStreamer.h"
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
            EarthExperience->GenerateRegion(FIntPoint::ZeroValue);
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
    }
}
