#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Character.h"
#include "OCPlayerCharacter.generated.h"

class USpringArmComponent;
class UCameraComponent;

UCLASS()
class OMNIVERSECHRONICLES_API AOCPlayerCharacter : public ACharacter
{
    GENERATED_BODY()

public:
    AOCPlayerCharacter();

protected:
    virtual void SetupPlayerInputComponent(UInputComponent* PlayerInputComponent) override;

private:
    void MoveForward(float Value);
    void MoveRight(float Value);
    void Turn(float Value);
    void LookUp(float Value);

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Camera", meta = (AllowPrivateAccess = "true"))
    TObjectPtr<USpringArmComponent> CameraBoom;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Camera", meta = (AllowPrivateAccess = "true"))
    TObjectPtr<UCameraComponent> FollowCamera;
};
