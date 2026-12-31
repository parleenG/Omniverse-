#pragma once

#include "CoreMinimal.h"
#include "Subsystems/WorldSubsystem.h"
#include "OCEarthExperience.generated.h"

UENUM(BlueprintType)
enum class EOCEarthBiome : uint8
{
    Temperate, Tropical, Desert, Tundra, Alpine, Wetland, Ocean, Volcanic, Urban
};

UENUM(BlueprintType)
enum class EOCEarthDiscoveryType : uint8
{
    AncientRuins, HiddenCave, DeepOceanTrench, WildlifeSanctuary, LostCity,
    ResearchOutpost, CrashSite, UndergroundNetwork, VolcanicCaldera,
    AuroraField, AlienArtifact, OrbitalElevator, Megastructure
};

UENUM(BlueprintType)
enum class EOCEarthEventType : uint8
{
    WildlifeMigration, MeteorShower, SolarStorm, ExtremeWeather,
    ArchaeologicalBreakthrough, FirstContactSignal, PowerGridBlackout,
    EcosystemRecovery, UnstableAnomaly
};

USTRUCT(BlueprintType)
struct OMNIVERSECHRONICLES_API FOCEarthDiscovery
{
    GENERATED_BODY()

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category="Earth")
    FString Id;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category="Earth")
    FText Name;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category="Earth")
    EOCEarthDiscoveryType Type = EOCEarthDiscoveryType::AncientRuins;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category="Earth")
    EOCEarthBiome Biome = EOCEarthBiome::Temperate;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category="Earth")
    FVector LocalPosition = FVector::ZeroVector;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category="Earth")
    int32 Seed = 0;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category="Earth")
    int32 RecommendedPlayerLevel = 1;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category="Earth")
    bool bRequiresSpecialEquipment = false;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category="Earth")
    bool bDiscovered = false;
};

USTRUCT(BlueprintType)
struct OMNIVERSECHRONICLES_API FOCEarthWorldEvent
{
    GENERATED_BODY()

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category="Earth")
    FString Id;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category="Earth")
    EOCEarthEventType Type = EOCEarthEventType::WildlifeMigration;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category="Earth")
    FText Title;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category="Earth")
    int32 Seed = 0;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category="Earth")
    float DurationGameHours = 1.0f;
};

/**
 * Seeded Earth activity catalogue. It creates discoverable destinations and
 * world events without spawning every point as an actor. Stream nearby content
 * into the active world and persist discovery/event state in the save system.
 */
UCLASS()
class OMNIVERSECHRONICLES_API UOCEarthExperience : public UWorldSubsystem
{
    GENERATED_BODY()

public:
    UFUNCTION(BlueprintCallable, Category="Earth|Exploration")
    TArray<FOCEarthDiscovery> GenerateRegion(FIntPoint RegionCoordinate);

    UFUNCTION(BlueprintCallable, Category="Earth|Exploration")
    bool MarkDiscovered(const FString& DiscoveryId);

    UFUNCTION(BlueprintCallable, Category="Earth|Exploration")
    TArray<FOCEarthDiscovery> GetDiscoveries() const;

    UFUNCTION(BlueprintCallable, Category="Earth|World Events")
    FOCEarthWorldEvent GenerateWorldEvent(FIntPoint RegionCoordinate, int32 EventSlot) const;

    UFUNCTION(BlueprintPure, Category="Earth")
    int32 GetEarthSeed() const { return EarthSeed; }

    UFUNCTION(BlueprintCallable, Category="Earth")
    void SetEarthSeed(int32 NewSeed);

private:
    int32 EarthSeed = 20261231;

    UPROPERTY()
    TMap<FIntPoint, TArray<FOCEarthDiscovery>> GeneratedRegions;

    UPROPERTY()
    TMap<FString, FOCEarthDiscovery> DiscoveryIndex;

    static EOCEarthBiome RollBiome(FRandomStream& Random);
    static EOCEarthDiscoveryType RollDiscovery(EOCEarthBiome Biome, FRandomStream& Random);
    static FText MakeDiscoveryName(EOCEarthDiscoveryType Type, int32 NameSeed);
};
