#pragma once

#include "CoreMinimal.h"
#include "Subsystems/WorldSubsystem.h"
#include "OCUniverseDirector.generated.h"

UENUM(BlueprintType)
enum class EOCUniverseBodyType : uint8
{
    Star,
    Planet,
    Moon,
    BlackHole,
    Wormhole
};

/**
 * Fictional civilization progression used by Omniverse Chronicles.
 * Type 0-10 is a game-world scale, not an established scientific classification.
 */
UENUM(BlueprintType)
enum class EOCCivilizationType : uint8
{
    Type0,
    Type1,
    Type2,
    Type3,
    Type4,
    Type5,
    Type6,
    Type7,
    Type8,
    Type9,
    Type10
};

USTRUCT(BlueprintType)
struct OMNIVERSECHRONICLES_API FOCUniverseBody
{
    GENERATED_BODY()

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category="Universe")
    FString Id;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category="Universe")
    FString DisplayName;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category="Universe")
    EOCUniverseBodyType BodyType = EOCUniverseBodyType::Planet;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category="Universe")
    FVector Position = FVector::ZeroVector;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category="Universe")
    double RadiusKm = 0.0;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category="Universe")
    int32 ProceduralSeed = 0;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category="Universe")
    EOCCivilizationType Civilization = EOCCivilizationType::Type0;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category="Universe")
    bool bHasCivilization = false;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category="Universe")
    FString ParentId;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category="Universe")
    FString DestinationId;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category="Universe")
    FIntVector DestinationSector = FIntVector::ZeroValue;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category="Universe")
    bool bSurfaceExplorationSupported = true;
};

/**
 * Deterministic, sector-streamed universe catalogue.
 * It creates lightweight navigation records, not millions of loaded actors.
 */
UCLASS()
class OMNIVERSECHRONICLES_API UOCUniverseDirector : public UWorldSubsystem
{
    GENERATED_BODY()

public:
    UFUNCTION(BlueprintCallable, Category="Universe")
    TArray<FOCUniverseBody> GenerateSector(FIntVector SectorCoordinate);

    UFUNCTION(BlueprintCallable, Category="Universe")
    TArray<FOCUniverseBody> GetKnownBodies() const;

    UFUNCTION(BlueprintCallable, Category="Universe")
    bool FindBodyById(const FString& BodyId, FOCUniverseBody& OutBody) const;

    UFUNCTION(BlueprintCallable, Category="Universe|Travel")
    bool ResolveWormhole(const FString& WormholeId, TArray<FOCUniverseBody>& OutDestinationBodies);

    UFUNCTION(BlueprintCallable, Category="Universe")
    void SetUniverseSeed(int32 NewSeed);

    UFUNCTION(BlueprintPure, Category="Universe")
    int32 GetUniverseSeed() const { return UniverseSeed; }

    UFUNCTION(BlueprintPure, Category="Universe")
    double GetSectorSizeKm() const { return SectorSizeKm; }

private:
    int32 UniverseSeed = 730201;
    double SectorSizeKm = 100000000000.0; // 100 billion km per catalogue sector.

    UPROPERTY()
    TMap<FIntVector, TArray<FOCUniverseBody>> GeneratedSectors;

    UPROPERTY()
    TMap<FString, FOCUniverseBody> BodyIndex;

    EOCCivilizationType RollCivilization(FRandomStream& Random) const;
    FString MakeBodyId(FIntVector Sector, int32 LocalIndex, EOCUniverseBodyType Type) const;
};
