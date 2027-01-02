import { test, describe, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import {
  NarrativeScript,
  ScriptEvent,
  ScriptEventType,
  ActionType,
  Condition,
  ScriptContext,
  ScriptAction,
  createDefaultActionHandlers,
} from '../../src/story/narrative-script.js'

function createContext(overrides: Partial<ScriptContext> = {}): ScriptContext {
  return {
    timelineId: 'prime',
    tick: 0,
    variables: {},
    playerId: 'player',
    isPrimeTimeline: true,
    ...overrides,
  }
}

function createEvent(id: string, type: ScriptEventType, actions: ScriptAction[] = [], conditions?: Condition[]): ScriptEvent {
  return { id, type, priority: 0, conditions, actions }
}

function createAction(type: ActionType, payload?: Record<string, unknown>): ScriptAction {
  return { type, payload }
}

describe('NarrativeScript', () => {
  let script: NarrativeScript

  beforeEach(() => {
    script = new NarrativeScript()
  })

  test('adds and retrieves events', () => {
    const event: ScriptEvent = createEvent('event1', ScriptEventType.DIALOGUE)
    script.addEvent(event, 10)
    const events = script.getEventsForTick(10)
    assert.equal(events.length, 1)
    assert.equal(events[0].id, 'event1')
  })

  test('sorts events by tick', () => {
    script.addEvent(createEvent('event1', ScriptEventType.DIALOGUE), 20)
    script.addEvent(createEvent('event2', ScriptEventType.DIALOGUE), 10)
    script.addEvent(createEvent('event3', ScriptEventType.DIALOGUE), 30)

    const eventsAt10 = script.getEventsForTick(10)
    const eventsAt20 = script.getEventsForTick(20)
    const eventsAt30 = script.getEventsForTick(30)

    assert.equal(eventsAt10[0].id, 'event2')
    assert.equal(eventsAt20[0].id, 'event1')
    assert.equal(eventsAt30[0].id, 'event3')
  })

  test('adds multiple events at once', () => {
    const events: ScriptEvent[] = [
      createEvent('e1', ScriptEventType.DIALOGUE),
      createEvent('e2', ScriptEventType.DIALOGUE),
      createEvent('e3', ScriptEventType.DIALOGUE),
    ]
    script.addEvents(events, 15)

    const retrieved = script.getEventsForTick(15)
    assert.equal(retrieved.length, 3)
  })

  test('evaluates conditions', () => {
    const context = createContext({ variables: { flag: true, count: 5 } })

    const eqCondition: Condition = { variable: 'flag', operator: 'eq', value: true }
    const neqCondition: Condition = { variable: 'flag', operator: 'neq', value: false }
    const gtCondition: Condition = { variable: 'count', operator: 'gt', value: 3 }
    const ltCondition: Condition = { variable: 'count', operator: 'lt', value: 10 }
    const hasCondition: Condition = { variable: 'items', operator: 'has', value: 'sword' }
    const notHasCondition: Condition = { variable: 'items', operator: 'not_has', value: 'arrow' }

    assert.equal(script.evaluateConditions([eqCondition], context), true)
    assert.equal(script.evaluateConditions([neqCondition], context), true)
    assert.equal(script.evaluateConditions([gtCondition], context), true)
    assert.equal(script.evaluateConditions([ltCondition], context), true)
  })

  test('evaluates has and not_has on arrays', () => {
    const context = createContext({ variables: { items: ['sword', 'shield'] } })

    const hasCondition: Condition = { variable: 'items', operator: 'has', value: 'sword' }
    const notHasCondition: Condition = { variable: 'items', operator: 'not_has', value: 'arrow' }

    assert.equal(script.evaluateConditions([hasCondition], context), true)
    assert.equal(script.evaluateConditions([notHasCondition], context), true)
  })

  test('returns false when condition fails', () => {
    const context = createContext({ variables: { flag: false } })
    const condition: Condition = { variable: 'flag', operator: 'eq', value: true }
    assert.equal(script.evaluateConditions([condition], context), false)
  })

  test('processes event with actions', () => {
    const context = createContext()
    const handlers = createDefaultActionHandlers()

    const event = createEvent('event1', ScriptEventType.DIALOGUE, [
      createAction(ActionType.SET_VARIABLE, { key: 'testVar', value: 'testValue' }),
      createAction(ActionType.START_QUEST, { questId: 'quest1' }),
    ])

    script.addEvent(event, 10)
    const result = script.processEvent(event, context, handlers)

    assert.equal(result.success, true)
    assert.ok(result.executedActions.includes(ActionType.SET_VARIABLE))
    assert.ok(result.executedActions.includes(ActionType.START_QUEST))
    assert.equal(context.variables.testVar, 'testValue')
    assert.equal(context.variables.active_quest_quest1, true)
  })

  test('fails when conditions not met', () => {
    const context = createContext({ variables: { flag: false } })
    const handlers = createDefaultActionHandlers()

    const event = createEvent('event1', ScriptEventType.DIALOGUE, [
      createAction(ActionType.SET_VARIABLE, { key: 'testVar', value: 'testValue' }),
    ], [{ variable: 'flag', operator: 'eq', value: true }])

    script.addEvent(event, 10)
    const result = script.processEvent(event, context, handlers)

    assert.equal(result.success, false)
    assert.ok(result.errors?.includes('Conditions not met'))
  })

  test('fails when event already completed', () => {
    const context = createContext()
    const handlers = createDefaultActionHandlers()

    const event = createEvent('event1', ScriptEventType.DIALOGUE, [
      createAction(ActionType.SET_VARIABLE, { key: 'testVar', value: 'testValue' }),
    ])

    script.addEvent(event, 10)
    script.processEvent(event, context, handlers)
    const result = script.processEvent(event, context, handlers)

    assert.equal(result.success, false)
    assert.ok(result.errors?.includes('Event already completed'))
  })

  test('marks event as executed', () => {
    script.addEvent(createEvent('event1', ScriptEventType.DIALOGUE), 10)
    script.markEventAsExecuted('event1')
    assert.ok(script.isEventExecuted('event1'))
  })

  test('resets event execution status', () => {
    script.addEvent(createEvent('event1', ScriptEventType.DIALOGUE), 10)
    script.markEventAsExecuted('event1')
    script.resetEvent('event1')
    assert.ok(!script.isEventExecuted('event1'))
  })

  test('gets events by priority', () => {
    script.addEvent(createEvent('e1', ScriptEventType.DIALOGUE, [], []), 10)
    script.addEvent(createEvent('e2', ScriptEventType.DIALOGUE, [], []), 10)

    // Modify priority
    const events = script.getEventsForTick(10)
    ;(events[0] as ScriptEvent).priority = 1
    ;(events[1] as ScriptEvent).priority = 2

    const priority1 = script.getEventsByPriority(1)
    const priority2 = script.getEventsByPriority(2)

    assert.equal(priority1.length, 1)
    assert.equal(priority2.length, 1)
  })

  test('gets events by type', () => {
    script.addEvent(createEvent('e1', ScriptEventType.DIALOGUE), 10)
    script.addEvent(createEvent('e2', ScriptEventType.QUEST_START), 10)
    script.addEvent(createEvent('e3', ScriptEventType.DIALOGUE), 20)

    const dialogues = script.getEventsByType(ScriptEventType.DIALOGUE)
    const quests = script.getEventsByType(ScriptEventType.QUEST_START)

    assert.equal(dialogues.length, 2)
    assert.equal(quests.length, 1)
  })

  test('gets events in tick range', () => {
    script.addEvent(createEvent('e1', ScriptEventType.DIALOGUE), 10)
    script.addEvent(createEvent('e2', ScriptEventType.DIALOGUE), 20)
    script.addEvent(createEvent('e3', ScriptEventType.DIALOGUE), 30)

    const range = script.getEventsInTickRange(15, 25)
    assert.equal(range.length, 1)
    assert.equal(range[0].id, 'e2')
  })

  test('manages pending dialogues', () => {
    const event = createEvent('dialogue1', ScriptEventType.DIALOGUE)
    script.addPendingDialogue('dialogue1', event)

    const pending = script.getPendingDialogues()
    assert.ok(pending.has('dialogue1'))

    script.clearPendingDialogue('dialogue1')
    const pendingAfter = script.getPendingDialogues()
    assert.ok(!pendingAfter.has('dialogue1'))
  })

  test('clears all state', () => {
    script.addEvent(createEvent('e1', ScriptEventType.DIALOGUE), 10)
    script.addEvent(createEvent('e2', ScriptEventType.DIALOGUE), 20)
    script.addPendingDialogue('d1', createEvent('d1', ScriptEventType.DIALOGUE))
    script.markEventAsExecuted('e1')

    script.clearAll()

    assert.equal(script.getEventsForTick(10).length, 0)
    assert.equal(script.getEventsForTick(20).length, 0)
    assert.ok(!script.isEventExecuted('e1'))
    assert.equal(script.getPendingDialogues().size, 0)
  })

  test('gets specific event by id', () => {
    const event = createEvent('specific', ScriptEventType.DIALOGUE)
    script.addEvent(event, 10)

    const retrieved = script.getEvent('specific')
    assert.ok(retrieved)
    assert.equal(retrieved?.id, 'specific')
  })

  test('returns undefined for non-existent event', () => {
    const retrieved = script.getEvent('nonexistent')
    assert.equal(retrieved, undefined)
  })

  test('default action handlers work correctly', () => {
    const context = createContext()
    const handlers = createDefaultActionHandlers()

    handlers.get(ActionType.SET_VARIABLE)?.({ key: 'x', value: 42 }, context)
    assert.equal(context.variables.x, 42)

    handlers.get(ActionType.START_QUEST)?.({ questId: 'q1' }, context)
    assert.equal(context.variables.active_quest_q1, true)

    handlers.get(ActionType.COMPLETE_QUEST)?.({ questId: 'q1' }, context)
    assert.equal(context.variables.completed_quest_q1, true)
    assert.equal(context.variables.active_quest_q1, false)

    handlers.get(ActionType.GRANT_ITEM)?.({ itemId: 'sword' }, context)
    assert.ok((context.variables.inventory as string[]).includes('sword'))

    handlers.get(ActionType.MODIFY_THREAT)?.({ change: 10 }, context)
    assert.equal(context.variables.threat_level, 10)

    handlers.get(ActionType.MODIFY_TIER)?.({ tier: 5 }, context)
    assert.equal(context.variables.civilization_tier, 5)

    handlers.get(ActionType.REVEAL_MAP)?.({}, context)
    assert.equal(context.variables.map_revealed, true)
  })

  test('handles action handler errors gracefully', () => {
    const context = createContext()
    const handlers = createDefaultActionHandlers()

    // Use a handler that throws
    handlers.set(ActionType.SET_VARIABLE, () => { throw new Error('Handler error') })

    const event = createEvent('event1', ScriptEventType.DIALOGUE, [
      createAction(ActionType.SET_VARIABLE, { key: 'x', value: 1 }),
    ])

    script.addEvent(event, 10)
    const result = script.processEvent(event, context, handlers)

    assert.equal(result.success, false)
    assert.ok(result.errors?.some(e => e.includes('Handler error')))
  })
})