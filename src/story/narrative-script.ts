/**
 * Narrative script interpreter for timeline events and dialogues.
 * Processes YAML-like script events and manages story progression.
 */

export type ScriptEvent = {
  id: string;
  type: ScriptEventType;
  priority: number;
  conditions?: Condition[];
  actions: ScriptAction[];
  targets?: string[];
  metadata?: Record<string, unknown>;
};

export type ScriptAction = {
  type: ActionType;
  payload?: Record<string, unknown>;
  target?: string;
  branchId?: string;
};

export type Condition = {
  variable: string;
  operator: 'eq' | 'neq' | 'gt' | 'gte' | 'lt' | 'lte' | 'has' | 'not_has';
  value: unknown;
};

export type TimelineEvent = {
  tick: number;
  event: ScriptEvent;
};

export enum ScriptEventType {
  DIALOGUE = 'dialogue',
  QUEST_START = 'quest_start',
  QUEST_COMPLETE = 'quest_complete',
  WORLD_EVENT = 'world_event',
  CUTSCENE = 'cutscene',
  TIME_TRAVEL = 'time_travel',
  MULTIVERSE_INTEGRITY = 'multiverse_integrity',
}

export enum ActionType {
  SET_VARIABLE = 'set_variable',
  TRIGGER_DIALOGUE = 'trigger_dialogue',
  START_QUEST = 'start_quest',
  COMPLETE_QUEST = 'complete_quest',
  MODIFY_ENTITY = 'modify_entity',
  PLAY_SOUND = 'play_sound',
  SPAWN_NPC = 'spawn_npc',
  SPAWN_EVENT = 'spawn_event',
  MODIFY_TIER = 'modify_tier',
  REVEAL_MAP = 'reveal_map',
  GRANT_ITEM = 'grant_item',
  MODIFY_THREAT = 'modify_threat',
}

export interface ScriptContext {
  timelineId: string;
  tick: number;
  variables: Record<string, unknown>;
  playerId: string | null;
  currentBranch?: string;
  isPrimeTimeline: boolean;
}

export interface ScriptResult {
  success: boolean;
  executedActions: ActionType[];
  errors?: string[];
}

export class NarrativeScript {
  private events: TimelineEvent[] = [];
  private executedEventIds: Set<string> = new Set();
  private pendingDialogues: Map<string, ScriptEvent> = new Map();
  private completedEventIds: Set<string> = new Set();

  public addEvent(event: ScriptEvent, tick: number): void {
    const timelineEvent: TimelineEvent = { tick, event };
    this.events.push(timelineEvent);
    this.events.sort((a, b) => a.tick - b.tick);
  }

  public addEvents(events: ScriptEvent[], tick: number): void {
    for (const event of events) {
      this.addEvent(event, tick);
    }
  }

  public evaluateConditions(conditions: Condition[], context: ScriptContext): boolean {
    if (!conditions) return true;

    for (const condition of conditions) {
      const contextValue = context.variables[condition.variable];
      const result = this.compareValues(contextValue, condition);

      if (!result) return false;
    }

    return true;
  }

  private compareValues(actualValue: unknown, condition: Condition): boolean {
    switch (condition.operator) {
      case 'eq':
        return actualValue === condition.value;
      case 'neq':
        return actualValue !== condition.value;
      case 'gt':
        return typeof actualValue === 'number' && typeof condition.value === 'number' && actualValue > condition.value;
      case 'gte':
        return typeof actualValue === 'number' && typeof condition.value === 'number' && actualValue >= condition.value;
      case 'lt':
        return typeof actualValue === 'number' && typeof condition.value === 'number' && actualValue < condition.value;
      case 'lte':
        return typeof actualValue === 'number' && typeof condition.value === 'number' && actualValue <= condition.value;
      case 'has':
        return Array.isArray(actualValue) && (actualValue as unknown[]).includes(condition.value);
      case 'not_has':
        return Array.isArray(actualValue) && !(actualValue as unknown[]).includes(condition.value);
      default:
        return false;
    }
  }

  public getEventsForTick(tick: number): ScriptEvent[] {
    const eventsAtTick: ScriptEvent[] = [];

    for (const timelineEvent of this.events) {
      if (timelineEvent.tick === tick) {
        eventsAtTick.push(timelineEvent.event);
      }
    }

    return eventsAtTick;
  }

  public processEvent(
    event: ScriptEvent,
    context: ScriptContext,
    actionHandlers: Map<ActionType, (payload: Record<string, unknown>, context: ScriptContext) => unknown>
  ): ScriptResult {
    const result: ScriptResult = {
      success: true,
      executedActions: [],
      errors: [],
    };

    if (this.completedEventIds.has(event.id)) {
      return {
        success: false,
        executedActions: [],
        errors: ['Event already completed'],
      };
    }

    if (event.conditions && !this.evaluateConditions(event.conditions, context)) {
      return {
        success: false,
        executedActions: [],
        errors: ['Conditions not met'],
      };
    }

    for (const action of event.actions) {
      const handler = actionHandlers.get(action.type);

      if (!handler) {
        result.errors?.push(`No handler for action: ${action.type}`);
        result.success = false;
        continue;
      }

      try {
        const payload = action.payload ?? {};
        handler(payload, context);
        result.executedActions.push(action.type);
      } catch (error) {
        const errorMsg = error instanceof Error ? error.message : String(error);
        result.errors?.push(`Action ${action.type} failed: ${errorMsg}`);
        result.success = false;
      }
    }

    this.completedEventIds.add(event.id);

    return result;
  }

  public markEventAsExecuted(eventId: string): void {
    this.completedEventIds.add(eventId);
    this.executedEventIds.add(eventId);
  }

  public isEventExecuted(eventId: string): boolean {
    return this.executedEventIds.has(eventId);
  }

  public resetEvent(eventId: string): void {
    this.executedEventIds.delete(eventId);
    this.completedEventIds.delete(eventId);
  }

  public getPendingDialogues(): Map<string, ScriptEvent> {
    return new Map(this.pendingDialogues);
  }

  public addPendingDialogue(dialogueId: string, event: ScriptEvent): void {
    this.pendingDialogues.set(dialogueId, event);
  }

  public clearPendingDialogue(dialogueId: string): void {
    this.pendingDialogues.delete(dialogueId);
  }

  public clearAll(): void {
    this.events = [];
    this.executedEventIds.clear();
    this.pendingDialogues.clear();
    this.completedEventIds.clear();
  }

  public getEvent(id: string): ScriptEvent | undefined {
    return this.events.find(e => e.event.id === id)?.event;
  }

  public getEventsByPriority(priority: number): ScriptEvent[] {
    return this.events
      .filter(e => e.event.priority === priority)
      .map(e => e.event);
  }

  public getEventsByType(type: ScriptEventType): ScriptEvent[] {
    return this.events
      .filter(e => e.event.type === type)
      .map(e => e.event);
  }

  public getEventsInTickRange(startTick: number, endTick: number): ScriptEvent[] {
    return this.events
      .filter(e => e.tick >= startTick && e.tick <= endTick)
      .map(e => e.event);
  }
}

export function createDefaultActionHandlers(): Map<ActionType, (payload: Record<string, unknown>, context: ScriptContext) => unknown> {
  const handlers = new Map<ActionType, (payload: Record<string, unknown>, context: ScriptContext) => unknown>();

  handlers.set(ActionType.SET_VARIABLE, (payload, context) => {
    const { key, value } = payload;
    context.variables[key as string] = value;
  });

  handlers.set(ActionType.TRIGGER_DIALOGUE, (payload, context) => {
    const { dialogueId } = payload;
    context.variables[`pending_dialogue_${dialogueId}`] = true;
  });

  handlers.set(ActionType.START_QUEST, (payload, context) => {
    const { questId } = payload;
    context.variables[`active_quest_${questId}`] = true;
  });

  handlers.set(ActionType.COMPLETE_QUEST, (payload, context) => {
    const { questId } = payload;
    context.variables[`completed_quest_${questId}`] = true;
    context.variables[`active_quest_${questId}`] = false;
  });

  handlers.set(ActionType.MODIFY_ENTITY, (payload, context) => {
    const { entityId, modifications } = payload;
    context.variables[`entity_${entityId}`] = modifications;
  });

  handlers.set(ActionType.PLAY_SOUND, (payload, context) => {
    const { soundId } = payload;
    context.variables[`play_sound_${soundId}`] = true;
  });

  handlers.set(ActionType.SPAWN_NPC, (payload, context) => {
    const { npcId, position } = payload;
    context.variables[`spawn_${npcId}`] = position;
  });

  handlers.set(ActionType.SPAWN_EVENT, (payload, context) => {
    const { eventType, position } = payload;
    context.variables[`world_event_${eventType}`] = position;
  });

  handlers.set(ActionType.MODIFY_TIER, (payload, context) => {
    const { tier } = payload;
    context.variables['civilization_tier'] = tier;
  });

  handlers.set(ActionType.REVEAL_MAP, (payload, context) => {
    context.variables['map_revealed'] = true;
  });

  handlers.set(ActionType.GRANT_ITEM, (payload, context) => {
    const { itemId } = payload;
    const inventory = (context.variables['inventory'] as unknown[]) ?? [];
    inventory.push(itemId);
    context.variables['inventory'] = inventory;
  });

  handlers.set(ActionType.MODIFY_THREAT, (payload, context) => {
    const { change } = payload;
    const currentThreat = (context.variables['threat_level'] as number) ?? 0;
    context.variables['threat_level'] = Math.max(0, Math.min(100, currentThreat + (typeof change === 'number' ? change : 0)));
  });

  return handlers;
}
