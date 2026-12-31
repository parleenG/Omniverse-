#include "World/OCUniverseDirector.h"

#include "Engine/GameInstance.h"
#include "Engine/World.h"
#include "World/OCExplorationSaveSubsystem.h"

namespace
{
    constexpr double KmToCm = 100000.0;
    constexpr double AUInKm = 149597870.7;
}

void UOCUniverseDirector::SetUniverseSeed(int32 NewSeed)
{
    if (UniverseSeed != NewSeed)
    {
        UniverseSeed = NewSeed;
        GeneratedSectors.Reset();
        BodyIndex.Reset();
    }

    if (UWorld* World = GetWorld())
    {
        if (UGameInstance* GameInstance = World->GetGameInstance())
        {
            if (UOCExplorationSaveSubsystem* Save = GameInstance->GetSubsystem<UOCExplorationSaveSubsystem>())
            {
                Save->SetActiveUniverseSeed(NewSeed);
            }
        }
    }
}

TArray<FOCUniverseBody> UOCUniverseDirector::GetKnownBodies() const
{
    TArray<FOCUniverseBody> Result;
    BodyIndex.GenerateValueArray(Result);
    return Result;
}

bool UOCUniverseDirector::FindBodyById(const FString& BodyId, FOCUniverseBody& OutBody) const
{
    if (const FOCUniverseBody* Found = BodyIndex.Find(BodyId))
    {
        OutBody = *Found;
        return true;
    }
    return false;
}

FString UOCUniverseDirector::MakeBodyId(
    FIntVector Sector,
    int32 LocalIndex,
    EOCUniverseBodyType Type) const
{
    return FString::Printf(TEXT("%d:%d:%d:%d:%d"),
        Sector.X, Sector.Y, Sector.Z, LocalIndex, static_cast<int32>(Type));
}

EOCCivilizationType UOCUniverseDirector::RollCivilization(FRandomStream& Random) const
{
    // Higher tiers are deliberately rarer in the generated setting.
    const float Roll = Random.FRand();
    if (Roll > 0.999999f) return EOCCivilizationType::Type10;
    if (Roll > 0.99998f) return EOCCivilizationType::Type9;
    if (Roll > 0.9995f) return EOCCivilizationType::Type8;
    if (Roll > 0.995f) return EOCCivilizationType::Type7;
    if (Roll > 0.97f) return EOCCivilizationType::Type6;
    if (Roll > 0.90f) return EOCCivilizationType::Type5;
    if (Roll > 0.78f) return EOCCivilizationType::Type4;
    if (Roll > 0.58f) return EOCCivilizationType::Type3;
    if (Roll > 0.34f) return EOCCivilizationType::Type2;
    if (Roll > 0.12f) return EOCCivilizationType::Type1;
    return EOCCivilizationType::Type0;
}

TArray<FOCUniverseBody> UOCUniverseDirector::GenerateSector(FIntVector SectorCoordinate)
{
    if (const TArray<FOCUniverseBody>* Existing = GeneratedSectors.Find(SectorCoordinate))
    {
        return *Existing;
    }

    const uint32 SectorHash = HashCombine(
        HashCombine(GetTypeHash(SectorCoordinate.X), GetTypeHash(SectorCoordinate.Y)),
        GetTypeHash(SectorCoordinate.Z));
    FRandomStream Random(static_cast<int32>(SectorHash ^ static_cast<uint32>(UniverseSeed)));

    TArray<FOCUniverseBody> Bodies;
    const FVector SectorOrigin(
        static_cast<double>(SectorCoordinate.X) * SectorSizeKm * KmToCm,
        static_cast<double>(SectorCoordinate.Y) * SectorSizeKm * KmToCm,
        static_cast<double>(SectorCoordinate.Z) * SectorSizeKm * KmToCm);

    const FVector StarPosition = SectorOrigin + FVector(
        Random.FRandRange(0.15, 0.85) * SectorSizeKm * KmToCm,
        Random.FRandRange(0.15, 0.85) * SectorSizeKm * KmToCm,
        Random.FRandRange(0.15, 0.85) * SectorSizeKm * KmToCm);

    FOCUniverseBody Star;
    Star.Id = MakeBodyId(SectorCoordinate, 0, EOCUniverseBodyType::Star);
    Star.DisplayName = FString::Printf(TEXT("Helios-%d-%d-%d"),
        SectorCoordinate.X, SectorCoordinate.Y, SectorCoordinate.Z);
    Star.BodyType = EOCUniverseBodyType::Star;
    Star.Position = StarPosition;
    Star.RadiusKm = Random.FRandRange(400000.0, 1200000.0);
    Star.ProceduralSeed = Random.RandRange(1, MAX_int32);
    Star.bSurfaceExplorationSupported = false;
    Bodies.Add(Star);

    const int32 PlanetCount = Random.RandRange(3, 8);
    for (int32 PlanetIndex = 0; PlanetIndex < PlanetCount; ++PlanetIndex)
    {
        const double OrbitAU = 0.35 + PlanetIndex * Random.FRandRange(0.35, 1.15);
        const double OrbitKm = OrbitAU * AUInKm;
        const double Angle = Random.FRandRange(0.0f, 2.0f * PI);
        const double Inclination = Random.FRandRange(-0.12f, 0.12f);

        FOCUniverseBody Planet;
        Planet.Id = MakeBodyId(SectorCoordinate, PlanetIndex + 1, EOCUniverseBodyType::Planet);
        Planet.DisplayName = FString::Printf(TEXT("World-%d-%d-%d-%02d"),
            SectorCoordinate.X, SectorCoordinate.Y, SectorCoordinate.Z, PlanetIndex + 1);
        Planet.BodyType = EOCUniverseBodyType::Planet;
        Planet.Position = StarPosition + FVector(
            FMath::Cos(Angle) * OrbitKm * KmToCm,
            FMath::Sin(Angle) * OrbitKm * KmToCm,
            Inclination * OrbitKm * KmToCm);
        Planet.RadiusKm = Random.FRandRange(1800.0, 85000.0);
        Planet.ProceduralSeed = Random.RandRange(1, MAX_int32);
        Planet.ParentId = Star.Id;
        Planet.bHasCivilization = Random.FRand() < 0.24f;
        if (Planet.bHasCivilization)
        {
            Planet.Civilization = RollCivilization(Random);
        }
        Bodies.Add(Planet);
    }

    if (Random.FRand() < 0.035f)
    {
        FOCUniverseBody BlackHole;
        BlackHole.Id = MakeBodyId(SectorCoordinate, 90, EOCUniverseBodyType::BlackHole);
        BlackHole.DisplayName = FString::Printf(TEXT("Singularity-%d-%d-%d"),
            SectorCoordinate.X, SectorCoordinate.Y, SectorCoordinate.Z);
        BlackHole.BodyType = EOCUniverseBodyType::BlackHole;
        BlackHole.Position = SectorOrigin + FVector(
            Random.FRandRange(0.2, 0.8) * SectorSizeKm * KmToCm,
            Random.FRandRange(0.2, 0.8) * SectorSizeKm * KmToCm,
            Random.FRandRange(0.2, 0.8) * SectorSizeKm * KmToCm);
        BlackHole.RadiusKm = Random.FRandRange(15.0, 250000000.0);
        BlackHole.ProceduralSeed = Random.RandRange(1, MAX_int32);
        BlackHole.bSurfaceExplorationSupported = false;
        Bodies.Add(BlackHole);
    }

    if (Random.FRand() < 0.06f)
    {
        FOCUniverseBody Wormhole;
        Wormhole.Id = MakeBodyId(SectorCoordinate, 91, EOCUniverseBodyType::Wormhole);
        Wormhole.DisplayName = FString::Printf(TEXT("Transit-Gate-%d-%d-%d"),
            SectorCoordinate.X, SectorCoordinate.Y, SectorCoordinate.Z);
        Wormhole.BodyType = EOCUniverseBodyType::Wormhole;
        Wormhole.Position = SectorOrigin + FVector(
            Random.FRandRange(0.1, 0.9) * SectorSizeKm * KmToCm,
            Random.FRandRange(0.1, 0.9) * SectorSizeKm * KmToCm,
            Random.FRandRange(0.1, 0.9) * SectorSizeKm * KmToCm);
        Wormhole.RadiusKm = Random.FRandRange(10.0, 5000.0);
        Wormhole.ProceduralSeed = Random.RandRange(1, MAX_int32);
        Wormhole.bSurfaceExplorationSupported = false;
        Wormhole.DestinationSector = SectorCoordinate + FIntVector(
            Random.RandRange(-8, 8), Random.RandRange(-8, 8), Random.RandRange(-8, 8));
        if (Wormhole.DestinationSector == SectorCoordinate)
        {
            ++Wormhole.DestinationSector.X;
        }
        Wormhole.DestinationId = MakeBodyId(Wormhole.DestinationSector, 0, EOCUniverseBodyType::Star);
        Bodies.Add(Wormhole);
    }

    for (const FOCUniverseBody& Body : Bodies)
    {
        BodyIndex.Add(Body.Id, Body);
    }
    GeneratedSectors.Add(SectorCoordinate, Bodies);
    return Bodies;
}

bool UOCUniverseDirector::ResolveWormhole(
    const FString& WormholeId,
    TArray<FOCUniverseBody>& OutDestinationBodies)
{
    const FOCUniverseBody* Wormhole = BodyIndex.Find(WormholeId);
    if (!Wormhole || Wormhole->BodyType != EOCUniverseBodyType::Wormhole)
    {
        OutDestinationBodies.Reset();
        return false;
    }

    const FIntVector TargetSector = Wormhole->DestinationSector;
    OutDestinationBodies = GenerateSector(TargetSector);
    return !OutDestinationBodies.IsEmpty();
}
