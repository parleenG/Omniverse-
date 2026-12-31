#include "World/OCDiscoveryBeacon.h"

#include "Characters/OCPlayerCharacter.h"
#include "Kismet/GameplayStatics.h"
#include "Components/PointLightComponent.h"
#include "Components/SphereComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Components/TextRenderComponent.h"
#include "Engine/StaticMesh.h"
#include "Engine/World.h"
#include "World/OCEarthExperience.h"
#include "World/OCNarrativeDirector.h"

#include "UObject/ConstructorHelpers.h"

AOCDiscoveryBeacon::AOCDiscoveryBeacon()
{
    PrimaryActorTick.bCanEverTick = true;
    PrimaryActorTick.TickInterval = 0.2f;

    ProximitySphere = CreateDefaultSubobject<USphereComponent>(TEXT("ProximitySphere"));
    SetRootComponent(ProximitySphere);
    ProximitySphere->InitSphereRadius(300.0f);
    ProximitySphere->SetCollisionEnabled(ECollisionEnabled::NoCollision);
    ProximitySphere->SetGenerateOverlapEvents(false);

    static ConstructorHelpers::FObjectFinder<UStaticMesh> BeaconSphere(
        TEXT("/Engine/BasicShapes/Sphere.Sphere"));
    BeaconMesh = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("BeaconMesh"));
    BeaconMesh->SetupAttachment(ProximitySphere);
    if (BeaconSphere.Succeeded()) BeaconMesh->SetStaticMesh(BeaconSphere.Object);
    BeaconMesh->SetRelativeScale3D(FVector(0.72f));
    BeaconMesh->SetCollisionEnabled(ECollisionEnabled::NoCollision);
    BeaconMesh->SetGenerateOverlapEvents(false);

    BeaconLight = CreateDefaultSubobject<UPointLightComponent>(TEXT("BeaconLight"));
    BeaconLight->SetupAttachment(ProximitySphere);
    BeaconLight->SetRelativeLocation(FVector(0.0f, 0.0f, 35.0f));
    BeaconLight->SetIntensity(1800.0f);
    BeaconLight->SetAttenuationRadius(850.0f);
    BeaconLight->SetLightColor(FLinearColor(0.24f, 0.88f, 0.78f));

    BeaconLabel = CreateDefaultSubobject<UTextRenderComponent>(TEXT("BeaconLabel"));
    BeaconLabel->SetupAttachment(ProximitySphere);
    BeaconLabel->SetRelativeLocation(FVector(0.0f, 0.0f, 125.0f));
    BeaconLabel->SetHorizontalAlignment(EHTA_Center);
    BeaconLabel->SetVerticalAlignment(EVRTA_TextCenter);
    BeaconLabel->SetWorldSize(36.0f);
    BeaconLabel->SetTextRenderColor(FColor(180, 245, 230));
}

void AOCDiscoveryBeacon::InitializeFromDiscovery(
    const FString& InDiscoveryId,
    const FText& InDiscoveryName,
    const FText& InDescription)
{
    DiscoveryId = InDiscoveryId;
    DiscoveryName = InDiscoveryName;
    DiscoveryDescription = InDescription;
    if (IsValid(BeaconLabel))
    {
        BeaconLabel->SetText(DiscoveryName);
    }
}

void AOCDiscoveryBeacon::BeginPlay()
{
    Super::BeginPlay();
    if (UWorld* World = GetWorld())
    {
        const FVector Start = GetActorLocation() + FVector(0.0f, 0.0f, 12000.0f);
        const FVector End = GetActorLocation() - FVector(0.0f, 0.0f, 20000.0f);
        FHitResult Hit;
        FCollisionQueryParams Params(SCENE_QUERY_STAT(DiscoveryBeaconGrounding), false, this);
        if (APawn* Player = UGameplayStatics::GetPlayerPawn(this, 0))
        {
            Params.AddIgnoredActor(Player);
        }
        if (World->LineTraceSingleByChannel(Hit, Start, End, ECC_Visibility, Params))
        {
            SetActorLocation(Hit.Location + FVector(0.0f, 0.0f, 140.0f));
        }
    }
}

void AOCDiscoveryBeacon::Tick(float DeltaSeconds)
{
    Super::Tick(DeltaSeconds);
    TryRecordDiscovery();
}

void AOCDiscoveryBeacon::TryRecordDiscovery()
{
    if (bRecorded) return;
    APawn* Player = UGameplayStatics::GetPlayerPawn(this, 0);
    if (!IsValid(Player) || FVector::DistSquared2D(Player->GetActorLocation(), GetActorLocation()) > FMath::Square(360.0f))
    {
        return;
    }

    if (UWorld* World = GetWorld())
    {
        bool bSaved = false;
        if (UOCEarthExperience* EarthExperience = World->GetSubsystem<UOCEarthExperience>())
        {
            bSaved = EarthExperience->MarkDiscovered(DiscoveryId);
        }
        if (!bSaved)
        {
            if (UOCNarrativeDirector* Narrative = World->GetSubsystem<UOCNarrativeDirector>())
            {
                bSaved = Narrative->CompleteLead(DiscoveryId, DiscoveryName, DiscoveryDescription);
            }
        }
        if (bSaved)
        {
            bRecorded = true;
            SetActorTickEnabled(false);
            SetLifeSpan(8.0f);
            BeaconLabel->SetText(FText::FromString(TEXT("RECORDED")));
            BeaconLight->SetLightColor(FLinearColor(0.35f, 1.0f, 0.52f));
            BeaconLight->SetIntensity(650.0f);
        }
    }
}
