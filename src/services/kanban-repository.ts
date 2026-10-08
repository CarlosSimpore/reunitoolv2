export interface KanbanTask {
  id: string;
  reunion_id: string;
  titre: string;
  responsable_nom?: string;
  responsable_email?: string;
  echeance?: string;
  priorite: 'P1-Critique' | 'P2-Haute' | 'P3-Moyenne' | 'P4-Basse';
  statut: 'A_FAIRE' | 'EN_COURS' | 'TERMINE';
  ordre_affichage?: number;
  created_at?: string;
  meetingTitle?: string;
}

export interface IKanbanRepository {
  list(): Promise<KanbanTask[]>;
  updateStatus(taskId: string, status: 'A_FAIRE' | 'EN_COURS' | 'TERMINE'): Promise<boolean>;
}

export class HttpKanbanRepository implements IKanbanRepository {
  async list(): Promise<KanbanTask[]> {
    try {
      const res = await fetch('/api/kanban');
      if (res.ok) {
        const data = await res.json();
        return Array.isArray(data.list) ? data.list : Array.isArray(data) ? data : [];
      }
    } catch (err) {
      console.warn('[HttpKanbanRepository] Erreur lors de la récupération des tâches:', err);
    }
    return [];
  }

  async updateStatus(taskId: string, status: 'A_FAIRE' | 'EN_COURS' | 'TERMINE'): Promise<boolean> {
    try {
      const res = await fetch(`/api/kanban/${encodeURIComponent(taskId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ statut: status })
      });
      return res.ok;
    } catch (err) {
      console.error('[HttpKanbanRepository] Erreur lors de la mise à jour de statut:', err);
      return false;
    }
  }
}

export const kanbanRepository: IKanbanRepository = new HttpKanbanRepository();
