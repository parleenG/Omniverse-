#pragma once

#include "CoreMinimal.h"
#include "GameFramework/GameModeBase.h"

class AOCPlanetSurfaceStreamer;
#include "OCGameMode.generated.h"

UCLASS()
class OMNIVERSECHRONICLES_API AOCGameMode : public AGameModeBase
{
    GENERATED_BODY()

public:
    AOCGameMode();

    UPROPERTY(EditDefaultsOnly, BlueprintReadWrite, Category="World|Startup")
    bool bUseStreamedPlanetTerrain = false;

    UPROPERTY(EditDefaultsOnly, BlueprintReadWrite, Category="World|Startup")
    int32 PlanetStreamSeed = 1847;

protected:
    virtual void BeginPlay() override;
};
