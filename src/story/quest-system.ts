/**
 * Quest management, objectives, and multiverse consequence tracking.
 */

export type QuestStatus = 'not_started' | 'active' | 'completed' | 'failed';

export interface QuestObjective {
  id: string;
  description: string;
  type: 'kill' | 'collect' | 'explore' | 'talk' | 'interact' | 'timeline';
  targetId: string;
  targetCount: number;
  currentCount: number;
  isComplete: boolean;
}

export interface QuestDefinition {
  id: string;
  name: string;
  description: string;
  objectives: QuestObjective[];
  rewards: QuestReward[];
  prerequisites?: string[];
  multiverseConsequences?: Consequence[];
}

export interface QuestReward {
  type: 'xp' | 'item' | 'affinity' | 'tier';
  value: string | number;
}

export interface Consequence {
  timelineId: string;
  effectType: 'state_patch' | 'tier_change' | 'world_event';
  payload: Record<string, unknown>;
}

export interface QuestInstance {
  definitionId: string;
  status: QuestStatus;
  objectives: QuestObjective[];
  startTime: number;
}

export class QuestSystem {
  private quests: Map<string, QuestDefinition> = new Map();
  private activeQuests: Map<string, QuestInstance> = new Map();
  private completedQuests: Set<string> = new Set();

  public registerQuest(quest: QuestDefinition): void {
    this.quests.set(quest.id, quest);
  }

  public startQuest(questId: string): boolean {
    if (this.completedQuests.has(questId) || this.activeQuests.has(questId)) return false;

    const questDef = this.quests.get(questId);
    if (!questDef) return false;

    // Check prerequisites
    if (questDef.prerequisites && !questDef.prerequisites.every(id => this.completedQuests.has(id))) {
      return false;
    }

    this.activeQuests.set(questId, {
      definitionId: questId,
      status: 'active',
      objectives: questDef.objectives.map(obj => ({ ...obj })),
      startTime: Date.now(),
    });

    return true;
  }

  public updateObjective(questId: string, objectiveId: string, count: number): void {
    const instance = this.activeQuests.get(questId);
    if (!instance || instance.status !== 'active') return;

    const objective = instance.objectives.find(o => o.id === objectiveId);
    if (!objective || objective.isComplete) return;

    objective.currentCount = Math.min(objective.targetCount, objective.currentCount + count);
    objective.isComplete = objective.currentCount >= objective.targetCount;

    if (instance.objectives.every(o => o.isComplete)) {
      instance.status = 'completed';
      this.completedQuests.add(questId);
      this.activeQuests.delete(questId);
      this.applyConsequences(questId);
    }
  }

  public getActiveQuests(): QuestInstance[] {
    return Array.from(this.activeQuests.values());
  }

  public isQuestCompleted(questId: string): boolean {
    return this.completedQuests.has(questId);
  }

  private applyConsequences(questId: string): void {
    const questDef = this.quests.get(questId);
    if (!questDef || !questDef.multiverseConsequences) return;

    // Apply consequences via system bus or directly to world/multiverse manager
    for (const consequence of questDef.multiverseConsequences) {
      // Logic to trigger consequence
    }
  }
}
