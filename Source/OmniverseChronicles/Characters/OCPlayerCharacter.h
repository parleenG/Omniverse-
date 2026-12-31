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
    void StartAim();
    void StopAim();
    void Fire();

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Camera", meta = (AllowPrivateAccess = "true"))
    TObjectPtr<USpringArmComponent> CameraBoom;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Camera", meta = (AllowPrivateAccess = "true"))
    TObjectPtr<UCameraComponent> FollowCamera;

    UPROPERTY(EditDefaultsOnly, Category = "TPS|Camera", meta = (ClampMin = "100.0"))
    float HipCameraArmLength = 360.0f;

    UPROPERTY(EditDefaultsOnly, Category = "TPS|Camera", meta = (ClampMin = "100.0"))
    float AimCameraArmLength = 220.0f;

    UPROPERTY(EditDefaultsOnly, Category = "TPS|Camera")
    FVector HipCameraOffset = FVector(0.0f, 65.0f, 70.0f);

    UPROPERTY(EditDefaultsOnly, Category = "TPS|Camera")
    FVector AimCameraOffset = FVector(0.0f, 78.0f, 62.0f);

    UPROPERTY(EditDefaultsOnly, Category = "TPS|Combat", meta = (ClampMin = "1000.0"))
    float HitscanRange = 12000.0f;

    UPROPERTY(EditDefaultsOnly, Category = "TPS|Combat", meta = (ClampMin = "0.0"))
    float HitscanDamage = 25.0f;

    bool bIsAiming = false;
};
