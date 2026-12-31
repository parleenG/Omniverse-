#include "Characters/OCPlayerCharacter.h"

#include "Camera/CameraComponent.h"
#include "Components/InputComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Engine/StaticMesh.h"
#include "Materials/MaterialInterface.h"
#include "UObject/ConstructorHelpers.h"
#include "Engine/GameInstance.h"
#include "World/OCExplorationSaveSubsystem.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "GameFramework/Controller.h"
#include "GameFramework/SpringArmComponent.h"

AOCPlayerCharacter::AOCPlayerCharacter()
{
    PrimaryActorTick.bCanEverTick = true;
    PrimaryActorTick.TickInterval = 0.05f;

    bUseControllerRotationPitch = false;
    bUseControllerRotationYaw = false;
    bUseControllerRotationRoll = false;

    GetCharacterMovement()->bOrientRotationToMovement = true;
    GetCharacterMovement()->RotationRate = FRotator(0.0f, 540.0f, 0.0f);
    GetCharacterMovement()->JumpZVelocity = 520.0f;
    GetCharacterMovement()->AirControl = 0.30f;
    GetCharacterMovement()->MaxWalkSpeed = 420.0f;

    static ConstructorHelpers::FObjectFinder<UStaticMesh> CylinderMesh(
        TEXT("/Engine/BasicShapes/Cylinder.Cylinder"));
    static ConstructorHelpers::FObjectFinder<UStaticMesh> SphereMesh(
        TEXT("/Engine/BasicShapes/Sphere.Sphere"));
    static ConstructorHelpers::FObjectFinder<UStaticMesh> CubeMesh(
        TEXT("/Engine/BasicShapes/Cube.Cube"));
    static ConstructorHelpers::FObjectFinder<UMaterialInterface> SuitMaterial(
        TEXT("/Game/Materials/M_ExplorerSuit.M_ExplorerSuit"));
    static ConstructorHelpers::FObjectFinder<UMaterialInterface> TrimMaterial(
        TEXT("/Game/Materials/M_ExplorerTrim.M_ExplorerTrim"));
    static ConstructorHelpers::FObjectFinder<UMaterialInterface> VisorMaterial(
        TEXT("/Game/Materials/M_ExplorerVisor.M_ExplorerVisor"));

    auto ConfigureExplorerPart = [this](
        UStaticMeshComponent* Component,
        UStaticMesh* Mesh,
        const FVector& Location,
        const FVector& Scale)
    {
        Component->SetupAttachment(RootComponent);
        if (IsValid(Mesh)) Component->SetStaticMesh(Mesh);
        Component->SetRelativeLocation(Location);
        Component->SetRelativeScale3D(Scale);
        Component->SetCollisionEnabled(ECollisionEnabled::NoCollision);
        Component->SetGenerateOverlapEvents(false);
        Component->SetCastShadow(true);
    };

    ExplorerTorso = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("ExplorerTorso"));
    ConfigureExplorerPart(ExplorerTorso, CylinderMesh.Object, FVector(0.0f, 0.0f, 0.0f), FVector(0.28f, 0.28f, 0.42f));

    ExplorerHelmet = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("ExplorerHelmet"));
    ConfigureExplorerPart(ExplorerHelmet, SphereMesh.Object, FVector(0.0f, 0.0f, 74.0f), FVector(0.34f));

    ExplorerVisor = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("ExplorerVisor"));
    ConfigureExplorerPart(ExplorerVisor, SphereMesh.Object, FVector(25.0f, 0.0f, 75.0f), FVector(0.27f, 0.12f, 0.17f));

    ExplorerPack = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("ExplorerPack"));
    ConfigureExplorerPart(ExplorerPack, CubeMesh.Object, FVector(-23.0f, 0.0f, 8.0f), FVector(0.23f, 0.31f, 0.27f));

    LeftArm = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("LeftArm"));
    ConfigureExplorerPart(LeftArm, CylinderMesh.Object, FVector(0.0f, -34.0f, 18.0f), FVector(0.12f, 0.12f, 0.34f));

    RightArm = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("RightArm"));
    ConfigureExplorerPart(RightArm, CylinderMesh.Object, FVector(0.0f, 34.0f, 18.0f), FVector(0.12f, 0.12f, 0.34f));

    LeftLeg = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("LeftLeg"));
    ConfigureExplorerPart(LeftLeg, CylinderMesh.Object, FVector(0.0f, -14.0f, -48.0f), FVector(0.14f, 0.14f, 0.36f));

    RightLeg = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("RightLeg"));
    ConfigureExplorerPart(RightLeg, CylinderMesh.Object, FVector(0.0f, 14.0f, -48.0f), FVector(0.14f, 0.14f, 0.36f));

    if (SuitMaterial.Succeeded())
    {
        ExplorerTorso->SetMaterial(0, SuitMaterial.Object);
        LeftArm->SetMaterial(0, SuitMaterial.Object);
        RightArm->SetMaterial(0, SuitMaterial.Object);
        LeftLeg->SetMaterial(0, SuitMaterial.Object);
        RightLeg->SetMaterial(0, SuitMaterial.Object);
    }
    if (TrimMaterial.Succeeded())
    {
        ExplorerHelmet->SetMaterial(0, TrimMaterial.Object);
        ExplorerPack->SetMaterial(0, TrimMaterial.Object);
    }
    if (VisorMaterial.Succeeded())
    {
        ExplorerVisor->SetMaterial(0, VisorMaterial.Object);
    }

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
    const float SpeedAlpha = FMath::Clamp(GetVelocity().Size2D() / FMath::Max(GetCharacterMovement()->MaxWalkSpeed, 1.0f), 0.0f, 1.0f);
    const float Swing = SpeedAlpha > 0.03f && GetWorld()
        ? FMath::Sin(GetWorld()->GetTimeSeconds() * 9.0f) * 28.0f * SpeedAlpha
        : 0.0f;
    LeftArm->SetRelativeRotation(FRotator(Swing, 0.0f, 0.0f));
    RightArm->SetRelativeRotation(FRotator(-Swing, 0.0f, 0.0f));
    LeftLeg->SetRelativeRotation(FRotator(-Swing, 0.0f, 0.0f));
    RightLeg->SetRelativeRotation(FRotator(Swing, 0.0f, 0.0f));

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
