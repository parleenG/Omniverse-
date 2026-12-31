import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { HUDManager, createHUDManager, HealthBarState } from '../../src/ui/hud-manager.js'
import { MenuSystem, createMenuSystem, MenuFocus } from '../../src/ui/menu-system.js'

describe('HUDManager', () => {
  const bar: HealthBarState = {
    id: 'player',
    label: 'Health',
    current: 100,
    max: 100,
    predictedDamage: 0,
    visible: true,
  }

  test('upserts and returns a copy of a health bar', () => {
    const hud = new HUDManager()
    hud.upsertHealthBar(bar)

    const copy = hud.getHealthBar('player')
    assert.ok(copy)
    assert.equal(copy.current, 100)

    // Mutating the returned copy must not affect internal state
    copy.current = 0
    assert.equal(hud.getHealthBar('player')!.current, 100)
  })

  test('clamps health update within [0, max]', () => {
    const hud = new HUDManager()
    hud.upsertHealthBar(bar)

    hud.updateHealth('player', 150, 40)
    assert.equal(hud.getHealthBar('player')!.current, 100)
    assert.equal(hud.getHealthBar('player')!.predictedDamage, 40)

    hud.updateHealth('player', -20)
    assert.equal(hud.getHealthBar('player')!.current, 0)

    // Unknown id is a no-op
    hud.updateHealth('missing', 50)
  })

  test('resource bars are independent and copied', () => {
    const hud = new HUDManager()
    hud.upsertResourceBar({
      id: 'mana', label: 'Mana', current: 50, max: 100, color: '#4a90e2', visible: true,
    })

    const bars = hud.getResourceBars()
    assert.equal(bars.length, 1)
    assert.equal(bars[0].current, 50)

    const missing = hud.getResourceBar('missing')
    assert.equal(missing, undefined)
  })

  test('quest log entries and objectives are deep copies', () => {
    const hud = new HUDManager()
    hud.setQuestLog([
      {
        questId: 'q1',
        title: 'Find the relic',
        status: 'active',
        objectives: [{ id: 'o1', description: 'Go north', current: 1, target: 3, complete: false }],
      },
    ])

    const log = hud.getQuestLog()
    assert.equal(log.length, 1)
    log[0].objectives[0].current = 999

    const again = hud.getQuestLog()
    assert.equal(again[0].objectives[0].current, 1)
  })

  test('timeline state is copied on set/get', () => {
    const hud = new HUDManager()
    hud.setTimeline({
      currentTimelineId: 'prime',
      nodes: [
        { id: 'n1', tick: 0, isPrime: true, civilizationTier: 0, children: ['n2'] },
      ],
      paradoxCount: 2,
    })

    const tl = hud.getTimeline()
    assert.equal(tl.currentTimelineId, 'prime')
    assert.equal(tl.nodes.length, 1)
    assert.equal(tl.paradoxCount, 2)

    tl.nodes[0].children.push('n3')
    const again = hud.getTimeline()
    assert.equal(again.nodes[0].children.length, 1)
  })

  test('visibility toggling works', () => {
    const hud = new HUDManager()
    hud.setVisible(false)
    assert.equal(hud.isVisible(), false)
    hud.setVisible(true)
    assert.equal(hud.isVisible(), true)
  })

  test('createHUDManager factory works', () => {
    const hud = createHUDManager({ scale: 2 })
    const cfg = hud.getConfig()
    assert.equal(cfg.scale, 2)
  })
})

describe('MenuSystem', () => {
  const focus: MenuFocus[] = [
    { elementId: 'resume', label: 'Resume', role: 'button' },
    { elementId: 'settings', label: 'Settings', role: 'button' },
    { elementId: 'quit', label: 'Quit', role: 'button' },
  ]

  test('push overlay and get top overlay', () => {
    const menu = new MenuSystem()
    menu.pushOverlay('pause', 'Paused', focus)
    const top = menu.getTopOverlay()
    assert.ok(top)
    assert.equal(top!.id, 'pause')
    assert.equal(top!.animationState, 'entering')
  })

  test('move focus wraps around', () => {
    const menu = new MenuSystem()
    menu.pushOverlay('pause', 'Paused', focus)
    // Focus starts at first element (index 0)
    assert.equal(menu.getFocusedIndex(), 0)

    // Up from first wraps to last
    const wrap = menu.moveFocus('up')
    assert.ok(wrap)
    assert.equal(wrap.elementId, 'quit')
    assert.equal(menu.getFocusedIndex(), 2)

    const up = menu.moveFocus('up')
    assert.ok(up)
    assert.equal(up.elementId, 'settings')
    assert.equal(menu.getFocusedIndex(), 1)
  })

  test('move focus down wraps', () => {
    const menu = new MenuSystem()
    menu.pushOverlay('pause', 'Paused', focus)
    menu.setFocusIndex(0)
    const down = menu.moveFocus('down')
    assert.ok(down)
    assert.equal(down.elementId, 'settings')
  })

  test('empty focus list returns undefined', () => {
    const menu = new MenuSystem()
    menu.pushOverlay('empty', 'Empty', [])
    assert.equal(menu.moveFocus('down'), undefined)
    // When overlay has no focusable elements, focusedIndex is -1
    assert.equal(menu.getFocusedIndex(), -1)
  })

  test('pop overlay removes from stack', () => {
    const menu = new MenuSystem()
    menu.pushOverlay('a', 'A', focus)
    menu.pushOverlay('b', 'B', focus)
    assert.equal(menu.getOverlayCount(), 2)

    const popped = menu.popOverlay()
    assert.ok(popped)
    assert.equal(popped!.id, 'b')
    assert.equal(menu.getTopOverlay()!.id, 'a')
  })

  test('settings sliders and toggles are copied', () => {
    const menu = new MenuSystem()
    menu.addSlider({ id: 'sfx', label: 'SFX', min: 0, max: 100, value: 50, step: 5 })
    menu.addToggle({ id: 'fullscreen', label: 'Fullscreen', value: true })

    menu.setSliderValue('sfx', 200)
    assert.equal(menu.getSliderValue('sfx'), 100)
    menu.setSliderValue('sfx', -10)
    assert.equal(menu.getSliderValue('sfx'), 0)

    menu.setToggleValue('fullscreen', false)
    assert.equal(menu.getToggleValue('fullscreen'), false)

    const state = menu.getSettingsState()
    state.sliders.set('sfx', { ...state.sliders.get('sfx')!, value: 999 })
    assert.equal(menu.getSliderValue('sfx'), 0)
  })

  test('clear overlays empties stack', () => {
    const menu = new MenuSystem()
    menu.pushOverlay('a', 'A', focus)
    menu.clearOverlays()
    assert.equal(menu.getOverlayCount(), 0)
    assert.equal(menu.getStack().length, 0)
  })

  test('createMenuSystem factory works', () => {
    const menu = createMenuSystem()
    menu.setAnimationDurationMs(150)
    assert.equal(menu.getAnimationDurationMs(), 150)
  })
})