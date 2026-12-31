#include "Characters/OCPlayerCharacter.h"

#include "Camera/CameraComponent.h"
#include "Components/InputComponent.h"
#include "Engine/GameInstance.h"
#include "World/OCExplorationSaveSubsystem.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "GameFramework/Controller.h"
#include "GameFramework/SpringArmComponent.h"

AOCPlayerCharacter::AOCPlayerCharacter()
{
    PrimaryActorTick.bCanEverTick = true;
    PrimaryActorTick.TickInterval = 5.0f;

    bUseControllerRotationPitch = false;
    bUseControllerRotationYaw = false;
    bUseControllerRotationRoll = false;

    GetCharacterMovement()->bOrientRotationToMovement = true;
    GetCharacterMovement()->RotationRate = FRotator(0.0f, 540.0f, 0.0f);
    GetCharacterMovement()->JumpZVelocity = 520.0f;
    GetCharacterMovement()->AirControl = 0.30f;
    GetCharacterMovement()->MaxWalkSpeed = 420.0f;

    CameraBoom = CreateDefaultSubobject<USpringArmComponent>(TEXT("CameraBoom"));
    CameraBoom->SetupAttachment(RootComponent);
    CameraBoom->TargetArmLength = HipCameraArmLength;
    CameraBoom->SocketOffset = HipCameraOffset;
    CameraBoom->bUsePawnControlRotation = true;
    CameraBoom->bDoCollisionTest = true;
    CameraBoom->ProbeSize = 12.0f;
    CameraBoom->bEnableCameraLag = true;
    CameraBoom->CameraLagSpeed = 12.0f;
    CameraBoom->bEnableCameraRotationLag = true;
    CameraBoom->CameraRotationLagSpeed = 16.0f;

    FollowCamera = CreateDefaultSubobject<UCameraComponent>(TEXT("FollowCamera"));
    FollowCamera->SetupAttachment(CameraBoom, USpringArmComponent::SocketName);
    FollowCamera->bUsePawnControlRotation = false;
    FollowCamera->FieldOfView = 90.0f;
}

void AOCPlayerCharacter::BeginPlay()
{
    Super::BeginPlay();
    if (UGameInstance* GameInstance = GetGameInstance())
    {
        if (UOCExplorationSaveSubsystem* Save = GameInstance->GetSubsystem<UOCExplorationSaveSubsystem>())
        {
            FTransform SavedTransform;
            if (Save->TryGetSavedPlayerTransform(SavedTransform) && SavedTransform.IsValid())
            {
                SetActorTransform(SavedTransform, false, nullptr, ETeleportType::TeleportPhysics);
            }
        }
    }
}

void AOCPlayerCharacter::Tick(float DeltaSeconds)
{
    Super::Tick(DeltaSeconds);
    SaveElapsed += DeltaSeconds;
    if (SaveElapsed < 30.0f) return;

    if (UGameInstance* GameInstance = GetGameInstance())
    {
        if (UOCExplorationSaveSubsystem* Save = GameInstance->GetSubsystem<UOCExplorationSaveSubsystem>())
        {
            Save->SavePlayerTransform(GetActorTransform());
            Save->SaveNow();
        }
    }
    SaveElapsed = 0.0f;
}

void AOCPlayerCharacter::EndPlay(const EEndPlayReason::Type EndPlayReason)
{
    if (UGameInstance* GameInstance = GetGameInstance())
    {
        if (UOCExplorationSaveSubsystem* Save = GameInstance->GetSubsystem<UOCExplorationSaveSubsystem>())
        {
            Save->SavePlayerTransform(GetActorTransform());
            Save->SaveNow();
        }
    }
    Super::EndPlay(EndPlayReason);
}

void AOCPlayerCharacter::SetupPlayerInputComponent(UInputComponent* PlayerInputComponent)
{
    Super::SetupPlayerInputComponent(PlayerInputComponent);
    check(PlayerInputComponent);

    PlayerInputComponent->BindAxis(TEXT("MoveForward"), this, &AOCPlayerCharacter::MoveForward);
    PlayerInputComponent->BindAxis(TEXT("MoveRight"), this, &AOCPlayerCharacter::MoveRight);
    PlayerInputComponent->BindAxis(TEXT("Turn"), this, &AOCPlayerCharacter::Turn);
    PlayerInputComponent->BindAxis(TEXT("LookUp"), this, &AOCPlayerCharacter::LookUp);
    PlayerInputComponent->BindAction(TEXT("Jump"), IE_Pressed, this, &ACharacter::Jump);
    PlayerInputComponent->BindAction(TEXT("Jump"), IE_Released, this, &ACharacter::StopJumping);
    PlayerInputComponent->BindAction(TEXT("Focus"), IE_Pressed, this, &AOCPlayerCharacter::StartFocus);
    PlayerInputComponent->BindAction(TEXT("Focus"), IE_Released, this, &AOCPlayerCharacter::StopFocus);
}

void AOCPlayerCharacter::MoveForward(float Value)
{
    if (Controller && !FMath::IsNearlyZero(Value))
    {
        const FRotator YawRotation(0.0f, Controller->GetControlRotation().Yaw, 0.0f);
        AddMovementInput(FRotationMatrix(YawRotation).GetUnitAxis(EAxis::X), Value);
    }
}

void AOCPlayerCharacter::MoveRight(float Value)
{
    if (Controller && !FMath::IsNearlyZero(Value))
    {
        const FRotator YawRotation(0.0f, Controller->GetControlRotation().Yaw, 0.0f);
        AddMovementInput(FRotationMatrix(YawRotation).GetUnitAxis(EAxis::Y), Value);
    }
}

void AOCPlayerCharacter::Turn(float Value)
{
    AddControllerYawInput(Value);
}

void AOCPlayerCharacter::LookUp(float Value)
{
    AddControllerPitchInput(Value);
}

void AOCPlayerCharacter::StartFocus()
{
    if (bIsFocusing) return;
    bIsFocusing = true;
    CameraBoom->TargetArmLength = FocusCameraArmLength;
    CameraBoom->SocketOffset = FocusCameraOffset;
    FollowCamera->SetFieldOfView(68.0f);
    bUseControllerRotationYaw = true;
    GetCharacterMovement()->bOrientRotationToMovement = false;
    GetCharacterMovement()->MaxWalkSpeed = 280.0f;
}

void AOCPlayerCharacter::StopFocus()
{
    if (!bIsFocusing) return;
    bIsFocusing = false;
    CameraBoom->TargetArmLength = HipCameraArmLength;
    CameraBoom->SocketOffset = HipCameraOffset;
    FollowCamera->SetFieldOfView(90.0f);
    bUseControllerRotationYaw = false;
    GetCharacterMovement()->bOrientRotationToMovement = true;
    GetCharacterMovement()->MaxWalkSpeed = 420.0f;
}
