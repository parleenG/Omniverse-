#include "World/OCWorldEnvironment.h"

#include "Components/DirectionalLightComponent.h"
#include "Components/ExponentialHeightFogComponent.h"
#include "Components/SceneComponent.h"
#include "Components/SkyAtmosphereComponent.h"
#include "Components/SkyLightComponent.h"
#include "Engine/DirectionalLight.h"

AOCWorldEnvironment::AOCWorldEnvironment()
{
    PrimaryActorTick.bCanEverTick = true;

    SceneRoot = CreateDefaultSubobject<USceneComponent>(TEXT("SceneRoot"));
    SetRootComponent(SceneRoot);

    SunLight = CreateDefaultSubobject<UDirectionalLightComponent>(TEXT("SunLight"));
    SunLight->SetupAttachment(SceneRoot);
    SunLight->SetMobility(EComponentMobility::Movable);
    SunLight->bAtmosphereSunLight = true;
    SunLight->AtmosphereSunLightIndex = 0;
    SunLight->SetIntensity(SunIntensity);
    SunLight->SetLightColor(FLinearColor(1.0f, 0.91f, 0.76f));

    MoonLight = CreateDefaultSubobject<UDirectionalLightComponent>(TEXT("MoonLight"));
    MoonLight->SetupAttachment(SceneRoot);
    MoonLight->SetMobility(EComponentMobility::Movable);
    MoonLight->SetIntensity(0.0f);
    MoonLight->SetLightColor(FLinearColor(0.30f, 0.43f, 0.72f));
    MoonLight->bAtmosphereSunLight = false;
    MoonLight->SetVisibility(false);

    SkyAtmosphere = CreateDefaultSubobject<USkyAtmosphereComponent>(TEXT("SkyAtmosphere"));
    SkyAtmosphere->SetupAttachment(SceneRoot);

    SkyLight = CreateDefaultSubobject<USkyLightComponent>(TEXT("SkyLight"));
    SkyLight->SetupAttachment(SceneRoot);
    SkyLight->SetMobility(EComponentMobility::Movable);
    SkyLight->SourceType = ESkyLightSourceType::SLS_CapturedScene;
    SkyLight->bRealTimeCapture = false;
    SkyLight->SetIntensity(DayAmbientIntensity);

    HeightFog = CreateDefaultSubobject<UExponentialHeightFogComponent>(TEXT("HeightFog"));
    HeightFog->SetupAttachment(SceneRoot);
    HeightFog->SetFogDensity(0.008f);
    HeightFog->SetFogHeightFalloff(0.2f);
    HeightFog->SetVolumetricFog(false);
}

void AOCWorldEnvironment::BeginPlay()
{
    Super::BeginPlay();
    UpdateSun();
    ApplyWeather();
}

void AOCWorldEnvironment::Tick(float DeltaSeconds)
{
    Super::Tick(DeltaSeconds);

    if (bAdvanceTime)
    {
        SetTimeOfDay(TimeOfDayHours + DeltaSeconds * HoursPerRealSecond);
    }
}

void AOCWorldEnvironment::SetTimeOfDay(float Hours)
{
    TimeOfDayHours = FMath::Fmod(Hours, 24.0f);
    if (TimeOfDayHours < 0.0f)
    {
        TimeOfDayHours += 24.0f;
    }
    UpdateSun();
}

void AOCWorldEnvironment::SetWeather(EOCWeatherState NewWeather)
{
    Weather = NewWeather;
    ApplyWeather();
}

void AOCWorldEnvironment::UpdateSun()
{
    // Noon places the sun high; midnight places it below the horizon.
    const float SolarPitch = (TimeOfDayHours / 24.0f) * 360.0f - 90.0f;
    const float Daylight = FMath::Clamp(
        FMath::Sin(FMath::DegreesToRadians((TimeOfDayHours - 6.0f) * 15.0f)),
        0.0f,
        1.0f);

    if (SunLight)
    {
        SunLight->SetWorldRotation(FRotator(-SolarPitch, -35.0f, 0.0f));
        SunLight->SetIntensity(SunIntensity * FMath::Lerp(0.015f, 1.0f, Daylight) * WeatherLightMultiplier);
        SunLight->SetLightColor(FLinearColor::LerpUsingHSV(
            FLinearColor(0.30f, 0.39f, 0.68f),
            FLinearColor(1.0f, 0.91f, 0.76f),
            Daylight));
    }

    // A restrained cool fill light keeps night scenes readable without
    // competing with the sun during daylight. It is a separate light so
    // mobile scalability can disable it independently if required.
    if (MoonLight)
    {
        const float Night = 1.0f - Daylight;
        MoonLight->SetWorldRotation(FRotator(-SolarPitch - 180.0f, 145.0f, 0.0f));
        MoonLight->SetIntensity(MoonlightIntensity * Night * WeatherLightMultiplier);
        MoonLight->SetVisibility(Night > 0.02f);
    }

    // Keep ambient fill in step with the solar cycle without enabling the
    // expensive real-time sky capture path on mobile hardware.
    if (SkyLight)
    {
        SkyLight->SetIntensity(FMath::Lerp(NightAmbientIntensity, DayAmbientIntensity, Daylight) * WeatherLightMultiplier);
        SkyLight->SetLightColor(FLinearColor::LerpUsingHSV(
            FLinearColor(0.30f, 0.37f, 0.55f),
            FLinearColor(1.0f, 0.96f, 0.88f),
            Daylight));
    }
}

void AOCWorldEnvironment::ApplyWeather()
{
    if (!HeightFog)
    {
        return;
    }

    float Density = 0.008f;
    WeatherLightMultiplier = 1.0f;
    FLinearColor FogColor(0.72f, 0.79f, 0.86f);

    switch (Weather)
    {
    case EOCWeatherState::Overcast:
        WeatherLightMultiplier = 0.68f;
        Density = 0.014f;
        FogColor = FLinearColor(0.48f, 0.53f, 0.59f);
        break;
    case EOCWeatherState::Foggy:
        WeatherLightMultiplier = 0.82f;
        Density = 0.055f;
        FogColor = FLinearColor(0.72f, 0.76f, 0.79f);
        break;
    case EOCWeatherState::Rain:
        WeatherLightMultiplier = 0.56f;
        Density = 0.022f;
        FogColor = FLinearColor(0.42f, 0.49f, 0.57f);
        break;
    case EOCWeatherState::Clear:
    default:
        break;
    }

    HeightFog->SetFogDensity(Density);
    HeightFog->SetFogInscatteringColor(FogColor);
    UpdateSun();
}
