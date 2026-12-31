#include "GameModes/OCGameMode.h"
#include "Characters/OCPlayerCharacter.h"

AOCGameMode::AOCGameMode()
{
    DefaultPawnClass = AOCPlayerCharacter::StaticClass();
}
