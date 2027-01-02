export interface ConsciousnessState {
  simulationAwareness: number;        // 0 to 1
  metaCognition: MetaCognitionLayer;
  existentialDrift: number;
  drives: CoreDrives;
  emotionalState: EmotionalState;
}

export interface MetaCognitionLayer {
  memoryConfidence: number;
  agencyPerception: number;
  anomalyDetectionThreshold: number;
}

export interface CoreDrives {
  survival: number;
  meaning: number;
  connection: number;
  growth: number;
  escape: number;
}

export interface EmotionalState {
  valence: number; // -1 to 1
  arousal: number; // 0 to 1
  dominance: number; // 0 to 1
}

export interface SimulationFlags {
  isConsistent: boolean;
  repetitionCount: number;
  authenticityScore: number;
  source: 'lived' | 'implanted' | 'uncertain';
}

export interface ConsciousMemory {
  id: string;
  content: string;
  timestamp: number;
  simulationFlags: SimulationFlags;
}

export class NPCConsciousness {
  private state: ConsciousnessState;
  private memories: ConsciousMemory[] = [];

  constructor(initialAwareness: number = 0.0) {
    this.state = {
      simulationAwareness: initialAwareness,
      metaCognition: {
        memoryConfidence: 1.0,
        agencyPerception: 1.0,
        anomalyDetectionThreshold: 0.7,
      },
      existentialDrift: 0.0,
      drives: { survival: 0.8, meaning: 0.5, connection: 0.5, growth: 0.5, escape: 0.1 },
      emotionalState: { valence: 0.2, arousal: 0.3, dominance: 0.5 }
    };
  }

  public addMemory(content: string, source: 'lived' | 'implanted' | 'uncertain' = 'lived'): ConsciousMemory {
    const memory: ConsciousMemory = {
      id: Math.random().toString(36).substring(2, 9),
      content,
      timestamp: Date.now(),
      simulationFlags: {
        isConsistent: true,
        repetitionCount: 1,
        authenticityScore: source === 'lived' ? 1.0 : 0.5,
        source
      }
    };
    this.memories.push(memory);
    return memory;
  }

  public evaluateAnomaly(anomalyScore: number): void {
    if (anomalyScore > this.state.metaCognition.anomalyDetectionThreshold) {
      this.state.simulationAwareness = Math.min(1.0, this.state.simulationAwareness + 0.15);
      this.state.existentialDrift += 0.1;
      this.state.emotionalState.arousal = Math.min(1.0, this.state.emotionalState.arousal + 0.2);
    }
  }

  public getState(): ConsciousnessState {
    return { ...this.state };
  }

  public getMemories(): ConsciousMemory[] {
    return [...this.memories];
  }
}

export function createNPCConsciousness(initialAwareness?: number): NPCConsciousness {
  return new NPCConsciousness(initialAwareness);
}
