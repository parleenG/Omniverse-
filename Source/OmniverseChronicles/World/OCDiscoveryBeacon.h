#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "OCDiscoveryBeacon.generated.h"

class USphereComponent;
class UStaticMeshComponent;
class UPointLightComponent;
class UTextRenderComponent;

/** A proximity-based, non-combat discovery point for the exploration loop. */
UCLASS()
class OMNIVERSECHRONICLES_API AOCDiscoveryBeacon : public AActor
{
    GENERATED_BODY()

public:
    AOCDiscoveryBeacon();

    void InitializeFromDiscovery(const FString& InDiscoveryId, const FText& InDiscoveryName);

protected:
    virtual void BeginPlay() override;

private:
    UPROPERTY(VisibleAnywhere, Category="Discovery")
    TObjectPtr<USphereComponent> ProximitySphere;

    UPROPERTY(VisibleAnywhere, Category="Discovery")
    TObjectPtr<UStaticMeshComponent> BeaconMesh;

    UPROPERTY(VisibleAnywhere, Category="Discovery")
    TObjectPtr<UPointLightComponent> BeaconLight;

    UPROPERTY(VisibleAnywhere, Category="Discovery")
    TObjectPtr<UTextRenderComponent> BeaconLabel;

    UPROPERTY()
    FString DiscoveryId;

    UPROPERTY()
    FText DiscoveryName;

    UFUNCTION()
    void HandleOverlap(
        UPrimitiveComponent* OverlappedComponent,
        AActor* OtherActor,
        UPrimitiveComponent* OtherComp,
        int32 OtherBodyIndex,
        bool bFromSweep,
        const FHitResult& SweepResult);
};
