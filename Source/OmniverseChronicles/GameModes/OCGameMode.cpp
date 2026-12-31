#include "GameModes/OCGameMode.h"

#include "Characters/OCPlayerCharacter.h"
#include "Engine/World.h"
#include "World/OCProceduralWorld.h"
#include "World/OCWorldEnvironment.h"
#include "World/OCEarthExperience.h"

AOCGameMode::AOCGameMode()
{
    DefaultPawnClass = AOCPlayerCharacter::StaticClass();
}

void AOCGameMode::BeginPlay()
{
    Super::BeginPlay();

    if (UWorld* World = GetWorld())
    {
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

        World->SpawnActor<AOCProceduralWorld>(
            AOCProceduralWorld::StaticClass(),
            FVector::ZeroVector,
            FRotator::ZeroRotator,
            SpawnParameters);
    }
}
