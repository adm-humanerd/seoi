
import { supabase } from '../supabaseClient.ts';

export const dbConfig = {
  // Columns Capability
  hasProfileId: true,      // history.profile_id 지원 여부
  hasDeepAnalysis: true,   // profiles.deep_analysis 지원 여부
  
  // Data Type Capability
  useIsoDate: false,       // false = Timestamp (Number/BigInt)
  
  // State
  isInitialized: false
};

// --- Helper: Payload Sanitizer ---
export const sanitizePayload = (table: string, payload: any) => {
  const cleanPayload = { ...payload };

  if (table === 'history' && !dbConfig.hasProfileId) {
    delete cleanPayload.profile_id;
  }
  if (table === 'profiles' && !dbConfig.hasDeepAnalysis) {
    delete cleanPayload.deep_analysis;
  }

  const dateFields = ['created_at', 'updated_at', 'analyzed_at', 'date_added', 'last_modified', 'last_triggered_at', 'last_used_at', 'scheduled_date'];
  
  dateFields.forEach(field => {
    if (cleanPayload[field] !== undefined && cleanPayload[field] !== null) {
      if (dbConfig.useIsoDate) {
        // Convert Number -> ISO String
        if (typeof cleanPayload[field] === 'number') {
          cleanPayload[field] = new Date(cleanPayload[field]).toISOString();
        }
      } else {
        // Convert String/Date -> Number (Timestamp)
        if (typeof cleanPayload[field] === 'string' || cleanPayload[field] instanceof Date) {
          cleanPayload[field] = new Date(cleanPayload[field]).getTime();
        }
      }
    }
  });

  return cleanPayload;
};

// --- Helper: Robust DB Operation Executor ---
export const performDbOperation = async (
  operationType: 'INSERT' | 'UPDATE' | 'DELETE',
  table: string,
  payload: any,
  matchConditions?: Record<string, any>
): Promise<any> => {
  
  let currentPayload = sanitizePayload(table, payload);
  let attempts = 0;
  const maxAttempts = 3;

  while (attempts < maxAttempts) {
    try {
      let query = supabase.from(table);
      let result;

      if (operationType === 'INSERT') {
        result = await query.insert(currentPayload).select();
      } else if (operationType === 'UPDATE') {
        let updateQuery = query.update(currentPayload);
        if (matchConditions) {
          Object.entries(matchConditions).forEach(([key, value]) => {
            updateQuery = updateQuery.eq(key, value);
          });
        }
        result = await updateQuery.select();
      } else if (operationType === 'DELETE') {
        let deleteQuery = query.delete();
        if (matchConditions) {
          Object.entries(matchConditions).forEach(([key, value]) => {
            deleteQuery = deleteQuery.eq(key, value);
          });
        }
        result = await deleteQuery;
      }

      if (result && result.error) throw result.error;
      
      dbConfig.isInitialized = true;
      return result?.data;

    } catch (error: any) {
      attempts++;
      
      const isRetryableSchemaError = 
        error.code === '42703' || // Column missing
        error.code === 'PGRST204' || // Column not found (PostgREST)
        error.code === '22008' || // Date/time field value out of range
        error.code === '22P02';   // Invalid input syntax (Type mismatch)

      if (isRetryableSchemaError) {
         console.warn(`[Auto-Fix] DB Schema mismatch detected (${attempts}/${maxAttempts}). Adjusting config and retrying...`);
      } else {
         console.warn(`DB Operation Failed (${attempts}/${maxAttempts}): ${error.code} - ${error.message}`);
      }

      // Exponential Backoff
      if (attempts < maxAttempts) {
        await new Promise(resolve => setTimeout(resolve, 1000 * Math.pow(2, attempts - 1)));
      }

      // Special Planner Error Check
      if (error.code === '42P01' && (table === 'campaigns' || table === 'content_nodes')) {
         throw new Error("PLANNER_TABLE_MISSING");
      }

      if (attempts >= maxAttempts) throw error; 

      let configChanged = false;

      // 1. Column Missing
      if (error.code === '42703' || error.code === 'PGRST204' || error.message?.includes('does not exist') || error.message?.includes('Could not find the')) {
        if (table === 'history' && error.message?.includes('profile_id')) {
          dbConfig.hasProfileId = false;
          configChanged = true;
        }
        if (table === 'profiles' && error.message?.includes('deep_analysis')) {
          dbConfig.hasDeepAnalysis = false;
          configChanged = true;
        }
      }

      // 2. Type Mismatch (Timestamp issues)
      if (error.code === '22008' || error.message?.includes('date/time field value out of range')) {
        if (!dbConfig.useIsoDate) {
           dbConfig.useIsoDate = true;
           configChanged = true;
        }
      } else if (error.code === '22P02' || error.message?.includes('invalid input syntax')) {
        dbConfig.useIsoDate = !dbConfig.useIsoDate;
        configChanged = true;
      }

      if (configChanged) {
        currentPayload = sanitizePayload(table, payload);
      }
    }
  }
};
