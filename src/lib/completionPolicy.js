import { deleteRow, insertRow, query, updateRow } from "./db";

export const COMPLETION_POLICIES = ["PROMPT", "HARD_PURGE", "ARCHIVE"];
export const COMPLETION_ACTIONS = ["UNDO", "DELETE", "KEEP"];
export const COMPLETION_TOAST_MS = 4000;

export const readCompletionPolicy = async () => {
  const rows = await query("SELECT config_value FROM app_config WHERE config_key = 'completion_policy'");
  const policy = rows[0]?.config_value;
  return COMPLETION_POLICIES.includes(policy) ? policy : "PROMPT";
};

export const writeCompletionPolicy = async (policy) => {
  if (!COMPLETION_POLICIES.includes(policy)) throw new TypeError("Invalid completion policy.");
  const existing = (await query("SELECT config_key FROM app_config WHERE config_key = 'completion_policy'"))[0];
  if (existing) {
    await updateRow("app_config", "config_key", "completion_policy", {
      config_value: policy,
      updated_at: Date.now(),
    });
  } else {
    await insertRow("app_config", "config_key", {
      config_key: "completion_policy",
      config_value: policy,
      updated_at: Date.now(),
    });
  }
  return policy;
};

export const applyTaskCompletionAction = async (taskId, action, completedAt = Date.now()) => {
  if (!COMPLETION_ACTIONS.includes(action)) throw new TypeError("Invalid completion action.");
  if (action === "UNDO") {
    await updateRow("dynamic_tasks", "id", taskId, { is_completed: 0, completed_at: null });
  } else if (action === "DELETE") {
    await deleteRow("dynamic_tasks", "id", taskId);
  } else {
    await updateRow("dynamic_tasks", "id", taskId, {
      is_archived: 1,
      is_completed: 1,
      completed_at: completedAt,
    });
  }
};

export const applyDoseCompletionAction = async (logId, action, administeredAt = Date.now()) => {
  if (!COMPLETION_ACTIONS.includes(action)) throw new TypeError("Invalid completion action.");
  if (action === "UNDO") {
    const log = (await query("SELECT medication_id, status, is_archived FROM medication_logs WHERE id = ?", [logId]))[0];
    if (log?.medication_id && log.status === "TAKEN" && !log.is_archived) {
      const medication = (await query("SELECT current_stock FROM medication_schedules WHERE id = ?", [log.medication_id]))[0];
      if (medication) {
        await updateRow("medication_schedules", "id", log.medication_id, {
          current_stock: Number(medication.current_stock) + 1,
          updated_at: administeredAt,
        });
      }
    }
    await deleteRow("medication_logs", "id", logId);
  } else if (action === "DELETE") {
    await deleteRow("medication_logs", "id", logId);
  } else {
    await updateRow("medication_logs", "id", logId, {
      status: "TAKEN",
      is_archived: 1,
      administered_epoch: Math.floor(administeredAt / 1000),
    });
  }
};

export const completionActionForTimeout = (policy) => {
  if (!COMPLETION_POLICIES.includes(policy)) throw new TypeError("Invalid completion policy.");
  if (policy === "HARD_PURGE") return "DELETE";
  if (policy === "ARCHIVE") return "KEEP";
  return "KEEP";
};

export const scheduleCompletionTimeout = (callback, delay = COMPLETION_TOAST_MS) => {
  if (typeof callback !== "function") throw new TypeError("Completion timeout requires a callback.");
  const timer = setTimeout(callback, delay);
  return () => clearTimeout(timer);
};
