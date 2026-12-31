#pragma once

#include "CoreMinimal.h"
#include "GameFramework/GameModeBase.h"
#include "OCGameMode.generated.h"

UCLASS()
class OMNIVERSECHRONICLES_API AOCGameMode : public AGameModeBase
{
    GENERATED_BODY()

public:
    AOCGameMode();

protected:
    virtual void BeginPlay() override;
};
