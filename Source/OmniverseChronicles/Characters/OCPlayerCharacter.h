#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Character.h"
#include "OCPlayerCharacter.generated.h"

class USpringArmComponent;
class UCameraComponent;
class UStaticMeshComponent;

UCLASS()
class OMNIVERSECHRONICLES_API AOCPlayerCharacter : public ACharacter
{
    GENERATED_BODY()

public:
    AOCPlayerCharacter();

protected:
    virtual void BeginPlay() override;
    virtual void Tick(float DeltaSeconds) override;
    virtual void EndPlay(const EEndPlayReason::Type EndPlayReason) override;
    virtual void SetupPlayerInputComponent(UInputComponent* PlayerInputComponent) override;

private:
    void MoveForward(float Value);
    void MoveRight(float Value);
    void Turn(float Value);
    void LookUp(float Value);
    void StartFocus();
    void StopFocus();

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Camera", meta = (AllowPrivateAccess = "true"))
    TObjectPtr<USpringArmComponent> CameraBoom;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Camera", meta = (AllowPrivateAccess = "true"))
    TObjectPtr<UCameraComponent> FollowCamera;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category="Explorer", meta=(AllowPrivateAccess="true"))
    TObjectPtr<UStaticMeshComponent> ExplorerTorso;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category="Explorer", meta=(AllowPrivateAccess="true"))
    TObjectPtr<UStaticMeshComponent> ExplorerHelmet;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category="Explorer", meta=(AllowPrivateAccess="true"))
    TObjectPtr<UStaticMeshComponent> ExplorerVisor;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category="Explorer", meta=(AllowPrivateAccess="true"))
    TObjectPtr<UStaticMeshComponent> ExplorerPack;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category="Explorer", meta=(AllowPrivateAccess="true"))
    TObjectPtr<UStaticMeshComponent> LeftArm;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category="Explorer", meta=(AllowPrivateAccess="true"))
    TObjectPtr<UStaticMeshComponent> RightArm;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category="Explorer", meta=(AllowPrivateAccess="true"))
    TObjectPtr<UStaticMeshComponent> LeftLeg;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category="Explorer", meta=(AllowPrivateAccess="true"))
    TObjectPtr<UStaticMeshComponent> RightLeg;

    UPROPERTY(EditDefaultsOnly, Category = "TPS|Camera", meta = (ClampMin = "100.0"))
    float HipCameraArmLength = 360.0f;

    UPROPERTY(EditDefaultsOnly, Category = "TPS|Camera", meta = (ClampMin = "100.0"))
    float FocusCameraArmLength = 220.0f;

    UPROPERTY(EditDefaultsOnly, Category = "TPS|Camera")
    FVector HipCameraOffset = FVector(0.0f, 65.0f, 70.0f);

    UPROPERTY(EditDefaultsOnly, Category = "TPS|Camera")
    FVector FocusCameraOffset = FVector(0.0f, 78.0f, 62.0f);

    bool bIsFocusing = false;
    float SaveElapsed = 0.0f;
};
