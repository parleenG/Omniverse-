import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { QuestSystem, QuestStatus, Quest, QuestObjective } from '../../src/story/quest-system.js'

describe('QuestSystem', () => {
  function createQuest(id: string, status = QuestStatus.AVAILABLE): Quest {
    const objective: QuestObjective = {
      id: 'obj1',
      type: 'kill',
      target: 'goblin',
      amount: 10,
      description: 'Kill 10 goblins',
      isCompleted: false
    }
    return {
      id,
      title: `Quest ${id}`,
      description: `Description for ${id}`,
      giverId: 'npc1',
      prerequisites: [],
      objectives: [objective],
      rewards: [{ xp: 100, currency: 50 }],
      status,
      isRepeatable: false
    }
  }

  test('adds and retrieves quests', () => {
    const qs = new QuestSystem()
    const quest = createQuest('test_quest')
    qs.addQuest(quest)

    const retrieved = qs.getQuest('test_quest')
    assert.ok(retrieved)
    assert.equal(retrieved?.title, 'Quest test_quest')
  })

  test('returns all quests', () => {
    const qs = new QuestSystem()
    qs.addQuest(createQuest('q1'))
    qs.addQuest(createQuest('q2'))

    const all = qs.getAllQuests()
    assert.equal(all.length, 2)
  })

  test('returns available quests only', () => {
    const qs = new QuestSystem()
    qs.addQuest(createQuest('available', QuestStatus.AVAILABLE))
    qs.addQuest(createQuest('in_progress', QuestStatus.IN_PROGRESS))
    qs.addQuest(createQuest('completed', QuestStatus.COMPLETED))

    const available = qs.getAvailableQuests()
    assert.equal(available.length, 2)
  })

  test('returns completed quests only', () => {
    const qs = new QuestSystem()
    qs.addQuest(createQuest('q1', QuestStatus.IN_PROGRESS))
    qs.addQuest(createQuest('q2', QuestStatus.COMPLETED))

    const completed = qs.getCompletedQuests()
    assert.equal(completed.length, 1)
    assert.equal(completed[0].id, 'q2')
  })

  describe('quest lifecycle', () => {
    test('starts a quest successfully', () => {
      const qs = new QuestSystem()
      qs.addQuest(createQuest('start_test'))

      const result = qs.startQuest('start_test')
      assert.equal(result, true)
      assert.equal(qs.getQuest('start_test')?.status, QuestStatus.IN_PROGRESS)
    })

    test('cannot start already started quest', () => {
      const qs = new QuestSystem()
      qs.addQuest(createQuest('already_started', QuestStatus.IN_PROGRESS))

      const result = qs.startQuest('already_started')
      assert.equal(result, false)
    })

    test('can start quest with prerequisites', () => {
      const qs = new QuestSystem()
      const prereq: Quest = {
        ...createQuest('prereq'),
        id: 'prereq',
        status: QuestStatus.COMPLETED
      }
      const main: Quest = {
        ...createQuest('main'),
        prerequisites: ['prereq']
      }

      qs.addQuest(prereq)
      qs.addQuest(main)

      assert.equal(qs.canStartQuest('main'), true)
    })

    test('cannot start quest without prerequisites', () => {
      const qs = new QuestSystem()
      const main: Quest = {
        ...createQuest('main'),
        prerequisites: ['missing_quest']
      }
      qs.addQuest(main)

      assert.equal(qs.canStartQuest('main'), false)
    })
  })

  describe('objective progress', () => {
    test('updates objective progress', () => {
      const qs = new QuestSystem()
      qs.addQuest(createQuest('progress_test'))

      qs.updateObjective('progress_test', 'obj1', 5)
      assert.equal(qs.getObjectiveProgress('progress_test', 'obj1'), 0.5)
    })

    test('caps progress at 100%', () => {
      const qs = new QuestSystem()
      qs.addQuest(createQuest('caps_test'))

      qs.updateObjective('caps_test', 'obj1', 15)
      assert.equal(qs.getObjectiveProgress('caps_test', 'obj1'), 1.0)
    })

    test('completes quest when all objectives done', () => {
      const qs = new QuestSystem()
      const quest = createQuest('auto_complete')
      const obj: QuestObjective = {
        id: 'obj1',
        type: 'kill',
        target: 'wolf',
        amount: 5,
        description: 'Kill 5 wolves',
        isCompleted: false
      }
      quest.objectives = [obj]
      qs.addQuest(quest)

      qs.startQuest('auto_complete')
      qs.updateObjective('auto_complete', 'obj1', 5)

      assert.equal(qs.getQuest('auto_complete')?.status, QuestStatus.COMPLETED)
    })
  })

  describe('quest completion', () => {
    test('completes quest and grants rewards', () => {
      const qs = new QuestSystem()
      const quest = createQuest('reward_test')
      quest.rewards = [{ xp: 200, currency: 100, items: ['sword'] }]
      qs.addQuest(quest)

      qs.startQuest('reward_test')
      const result = qs.completeQuest('reward_test')

      assert.equal(result, true)
      assert.equal(qs.getQuest('reward_test')?.status, QuestStatus.COMPLETED)
      assert.equal(qs.getRewardSum('reward_test'), 100)
    })

    test('fails a quest', () => {
      const qs = new QuestSystem()
      qs.addQuest(createQuest('fail_test'))

      qs.startQuest('fail_test')
      const result = qs.failQuest('fail_test')

      assert.equal(result, true)
      assert.equal(qs.getQuest('fail_test')?.status, QuestStatus.FAILED)
    })
  })

  describe('progress tracking', () => {
    test('calculates overall quest progress', () => {
      const qs = new QuestSystem()
      const quest = createQuest('progress_calc')
      quest.objectives = [
        { id: 'obj1', type: 'kill', target: 'goblin', amount: 10, description: 'Kill 10 goblins', isCompleted: false },
        { id: 'obj2', type: 'collect', target: 'herb', amount: 5, description: 'Collect 5 herbs', isCompleted: false }
      ]
      qs.addQuest(quest)

      qs.updateObjective('progress_calc', 'obj1', 5)
      assert.equal(qs.getQuestProgress('progress_calc'), 0.5)
    })
  })

  describe('reward management', () => {
    test('returns rewards as array copy', () => {
      const qs = new QuestSystem()
      qs.addQuest(createQuest('rewards_test'))

      const rewards1 = qs.getRewards('rewards_test')
      const rewards2 = qs.getRewards('rewards_test')

      rewards1.push({ currency: 999 })
      assert.equal(rewards2.length, 1)
    })

    test('sums currency rewards', () => {
      const qs = new QuestSystem()
      const quest = createQuest('sum_test')
      quest.rewards = [
        { currency: 50 },
        { currency: 30 },
        { xp: 100 }
      ]
      qs.addQuest(quest)

      assert.equal(qs.getRewardSum('sum_test'), 80)
    })
  })
})