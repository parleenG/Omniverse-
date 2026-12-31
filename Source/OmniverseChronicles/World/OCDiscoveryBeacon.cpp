#include "World/OCDiscoveryBeacon.h"

#include "Characters/OCPlayerCharacter.h"
#include "Components/PointLightComponent.h"
#include "Components/SphereComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Components/TextRenderComponent.h"
#include "Engine/StaticMesh.h"
#include "Engine/World.h"
#include "World/OCEarthExperience.h"

#include "UObject/ConstructorHelpers.h"

AOCDiscoveryBeacon::AOCDiscoveryBeacon()
{
    PrimaryActorTick.bCanEverTick = false;

    ProximitySphere = CreateDefaultSubobject<USphereComponent>(TEXT("ProximitySphere"));
    SetRootComponent(ProximitySphere);
    ProximitySphere->InitSphereRadius(300.0f);
    ProximitySphere->SetCollisionEnabled(ECollisionEnabled::QueryOnly);
    ProximitySphere->SetCollisionObjectType(ECC_WorldDynamic);
    ProximitySphere->SetCollisionResponseToAllChannels(ECR_Ignore);
    ProximitySphere->SetCollisionResponseToChannel(ECC_Pawn, ECR_Overlap);
    ProximitySphere->SetGenerateOverlapEvents(true);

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
    const FText& InDiscoveryName)
{
    DiscoveryId = InDiscoveryId;
    DiscoveryName = InDiscoveryName;
    if (IsValid(BeaconLabel))
    {
        BeaconLabel->SetText(DiscoveryName);
    }
}

void AOCDiscoveryBeacon::BeginPlay()
{
    Super::BeginPlay();
    ProximitySphere->OnComponentBeginOverlap.AddDynamic(this, &AOCDiscoveryBeacon::HandleOverlap);

    if (UWorld* World = GetWorld())
    {
        const FVector Start = GetActorLocation() + FVector(0.0f, 0.0f, 12000.0f);
        const FVector End = GetActorLocation() - FVector(0.0f, 0.0f, 20000.0f);
        FHitResult Hit;
        FCollisionQueryParams Params(SCENE_QUERY_STAT(DiscoveryBeaconGrounding), false, this);
        if (World->LineTraceSingleByChannel(Hit, Start, End, ECC_Visibility, Params))
        {
            SetActorLocation(Hit.Location + FVector(0.0f, 0.0f, 140.0f));
        }
    }
}

void AOCDiscoveryBeacon::HandleOverlap(
    UPrimitiveComponent* OverlappedComponent,
    AActor* OtherActor,
    UPrimitiveComponent* OtherComp,
    int32 OtherBodyIndex,
    bool bFromSweep,
    const FHitResult& SweepResult)
{
    if (!OtherActor || !OtherActor->IsA(AOCPlayerCharacter::StaticClass()))
    {
        return;
    }

    if (UWorld* World = GetWorld())
    {
        if (UOCEarthExperience* EarthExperience = World->GetSubsystem<UOCEarthExperience>())
        {
            if (EarthExperience->MarkDiscovered(DiscoveryId))
            {
                ProximitySphere->SetCollisionEnabled(ECollisionEnabled::NoCollision);
                BeaconLabel->SetText(FText::FromString(TEXT("RECORDED")));
                BeaconLight->SetLightColor(FLinearColor(0.35f, 1.0f, 0.52f));
                BeaconLight->SetIntensity(650.0f);
            }
        }
    }
}
