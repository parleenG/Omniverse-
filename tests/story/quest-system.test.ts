import { test, describe, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { QuestSystem, QuestStatus, QuestDefinition, QuestObjective, QuestReward, QuestInstance } from '../../src/story/quest-system.js'

function createQuestDef(id: string, overrides: Partial<QuestDefinition> = {}): QuestDefinition {
  const objective: QuestObjective = {
    id: 'obj1',
    description: 'Kill 10 goblins',
    type: 'kill',
    targetId: 'goblin',
    targetCount: 10,
    currentCount: 0,
    isComplete: false,
  }

  return {
    id,
    name: `Quest ${id}`,
    description: `Description for ${id}`,
    objectives: [objective],
    rewards: [{ type: 'xp', value: 100 }],
    prerequisites: [],
    ...overrides,
  }
}

describe('QuestSystem', () => {
  let system: QuestSystem

  beforeEach(() => {
    system = new QuestSystem()
  })

  test('registers and retrieves quest definitions', () => {
    const quest = createQuestDef('test_quest')
    system.registerQuest(quest)

    // QuestDefinition is stored but not directly retrievable - test via startQuest
    const started = system.startQuest('test_quest')
    assert.equal(started, true)
  })

  test('starts a quest successfully', () => {
    const quest = createQuestDef('start_test')
    system.registerQuest(quest)

    const result = system.startQuest('start_test')
    assert.equal(result, true)

    const activeQuests = system.getActiveQuests()
    assert.equal(activeQuests.length, 1)
    assert.equal(activeQuests[0].definitionId, 'start_test')
    assert.equal(activeQuests[0].status, 'active')
  })

  test('cannot start already active quest', () => {
    const quest = createQuestDef('already_started')
    system.registerQuest(quest)

    system.startQuest('already_started')
    const result = system.startQuest('already_started')
    assert.equal(result, false)
  })

  test('cannot start already completed quest', () => {
    const quest = createQuestDef('completed_quest')
    system.registerQuest(quest)

    system.startQuest('completed_quest')
    // Complete it by updating objective
    system.updateObjective('completed_quest', 'obj1', 10)

    const result = system.startQuest('completed_quest')
    assert.equal(result, false)
  })

  test('checks prerequisites before starting', () => {
    const prereq = createQuestDef('prereq')
    const main = createQuestDef('main', { prerequisites: ['prereq'] })

    system.registerQuest(prereq)
    system.registerQuest(main)

    // Should fail without prereq completed
    let result = system.startQuest('main')
    assert.equal(result, false)

    // Complete prereq
    system.startQuest('prereq')
    system.updateObjective('prereq', 'obj1', 10)

    // Should now succeed
    result = system.startQuest('main')
    assert.equal(result, true)
  })

  test('updates objective progress', () => {
    const quest = createQuestDef('progress_test')
    system.registerQuest(quest)
    system.startQuest('progress_test')

    system.updateObjective('progress_test', 'obj1', 5)

    const activeQuests = system.getActiveQuests()
    const updatedQuest = activeQuests[0]
    const objective = updatedQuest.objectives.find(o => o.id === 'obj1')
    assert.ok(objective)
    assert.equal(objective?.currentCount, 5)
    assert.equal(objective?.isComplete, false)
  })

  test('caps progress at targetCount', () => {
    const quest = createQuestDef('caps_test')
    system.registerQuest(quest)
    system.startQuest('caps_test')

    system.updateObjective('caps_test', 'obj1', 15)

    const activeQuests = system.getActiveQuests()
    const updatedQuest = activeQuests[0]
    const objective = updatedQuest.objectives.find(o => o.id === 'obj1')
    assert.ok(objective)
    assert.equal(objective?.currentCount, 10)
    assert.equal(objective?.isComplete, true)
  })

  test('completes quest when all objectives done', () => {
    const quest = createQuestDef('auto_complete')
    system.registerQuest(quest)
    system.startQuest('auto_complete')

    system.updateObjective('auto_complete', 'obj1', 10)

    // Quest should be completed and removed from active
    const activeQuests = system.getActiveQuests()
    assert.equal(activeQuests.length, 0)

    // Should be in completed
    assert.ok(system.isQuestCompleted('auto_complete'))
  })

  test('returns active quests', () => {
    const q1 = createQuestDef('q1')
    const q2 = createQuestDef('q2')
    system.registerQuest(q1)
    system.registerQuest(q2)

    system.startQuest('q1')
    system.startQuest('q2')

    const active = system.getActiveQuests()
    assert.equal(active.length, 2)
  })

  test('returns empty array when no active quests', () => {
    const active = system.getActiveQuests()
    assert.equal(active.length, 0)
  })

  test('isQuestCompleted returns correct status', () => {
    const quest = createQuestDef('completed_check')
    system.registerQuest(quest)

    assert.ok(!system.isQuestCompleted('completed_check'))

    system.startQuest('completed_check')
    assert.ok(!system.isQuestCompleted('completed_check'))

    system.updateObjective('completed_check', 'obj1', 10)
    assert.ok(system.isQuestCompleted('completed_check'))
  })

  test('handles multiple objectives', () => {
    const quest = createQuestDef('multi_obj', {
      objectives: [
        { id: 'obj1', description: 'Kill goblins', type: 'kill', targetId: 'goblin', targetCount: 5, currentCount: 0, isComplete: false },
        { id: 'obj2', description: 'Collect herbs', type: 'collect', targetId: 'herb', targetCount: 3, currentCount: 0, isComplete: false },
      ],
    })
    system.registerQuest(quest)
    system.startQuest('multi_obj')

    system.updateObjective('multi_obj', 'obj1', 5)

    let active = system.getActiveQuests()
    assert.equal(active.length, 1) // Still active - obj2 not done

    system.updateObjective('multi_obj', 'obj2', 3)

    active = system.getActiveQuests()
    assert.equal(active.length, 0) // Now completed

    assert.ok(system.isQuestCompleted('multi_obj'))
  })

  test('does not update completed objectives', () => {
    const quest = createQuestDef('no_double_count')
    system.registerQuest(quest)
    system.startQuest('no_double_count')

    system.updateObjective('no_double_count', 'obj1', 10) // Complete it
    system.updateObjective('no_double_count', 'obj1', 5) // Try to add more

    const active = system.getActiveQuests()
    assert.equal(active.length, 0) // Already completed

    // Should not error and count should remain at targetCount
    assert.ok(system.isQuestCompleted('no_double_count'))
  })

  test('does not update objectives for inactive quests', () => {
    const quest = createQuestDef('inactive_test')
    system.registerQuest(quest)
    // Don't start the quest

    system.updateObjective('inactive_test', 'obj1', 5)

    const active = system.getActiveQuests()
    assert.equal(active.length, 0)
  })

  test('QuestInstance has correct structure', () => {
    const quest = createQuestDef('structure_test')
    system.registerQuest(quest)
    system.startQuest('structure_test')

    const active = system.getActiveQuests()
    const instance = active[0]

    assert.ok(instance.definitionId)
    assert.ok(instance.status === 'active')
    assert.ok(Array.isArray(instance.objectives))
    assert.ok(typeof instance.startTime === 'number')
    assert.ok(instance.startTime > 0)
  })

  test('QuestObjective has targetId not target', () => {
    const quest = createQuestDef('target_id_test')
    system.registerQuest(quest)
    system.startQuest('target_id_test')

    const active = system.getActiveQuests()
    const objective = active[0].objectives[0]

    assert.ok('targetId' in objective)
    assert.equal(objective.targetId, 'goblin')
  })

  test('QuestStatus type values', () => {
    // TypeScript compile-time check - these should be valid
    const statuses: QuestStatus[] = ['not_started', 'active', 'completed', 'failed']
    assert.equal(statuses.length, 4)
  })

  test('QuestReward types', () => {
    const rewards: QuestReward[] = [
      { type: 'xp', value: 100 },
      { type: 'item', value: 'sword' },
      { type: 'affinity', value: 10 },
      { type: 'tier', value: 2 },
    ]
    assert.equal(rewards.length, 4)
  })

  test('QuestDefinition with multiverse consequences', () => {
    const quest = createQuestDef('consequence_test', {
      multiverseConsequences: [
        { timelineId: 'alt', effectType: 'state_patch', payload: { key: 'value' } },
        { timelineId: 'prime', effectType: 'tier_change', payload: { tier: 3 } },
      ],
    })
    system.registerQuest(quest)

    // Verify it's registered without error
    const started = system.startQuest('consequence_test')
    assert.equal(started, true)
  })

  test('applies consequences on completion', () => {
    const quest = createQuestDef('consequence_apply', {
      multiverseConsequences: [
        { timelineId: 'alt', effectType: 'state_patch', payload: { key: 'value' } },
      ],
    })
    system.registerQuest(quest)
    system.startQuest('consequence_apply')

    // This should not throw - the applyConsequences method is private but gets called
    system.updateObjective('consequence_apply', 'obj1', 10)

    assert.ok(system.isQuestCompleted('consequence_apply'))
  })
})