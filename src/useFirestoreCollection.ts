import { useState, useEffect, useCallback } from 'react';
import { collection, onSnapshot, doc, setDoc, deleteDoc, updateDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { useAuth } from './AuthProvider';

export function useFirestoreCollection<T extends { id: string }>(collectionName: string) {
  const { user } = useAuth();
  const [data, setData] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    
    setLoading(true);
    const collRef = collection(db, collectionName);
    const unsubscribe = onSnapshot(collRef, (snapshot) => {
      const docs = snapshot.docs.map(d => ({ ...d.data(), id: d.id } as T));
      setData(docs);
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, collectionName);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [collectionName, user]);

  const cleanUndefined = (obj: any): any => {
    if (obj === null || typeof obj !== 'object') return obj;
    if (Array.isArray(obj)) return obj.map(cleanUndefined);
    const newObj: any = {};
    for (const key in obj) {
      if (obj[key] !== undefined) {
        newObj[key] = cleanUndefined(obj[key]);
      }
    }
    return newObj;
  };

  const updateItem = async (id: string, updates: Partial<T>) => {
    try {
      await updateDoc(doc(db, collectionName, id), cleanUndefined(updates));
    } catch (e) {
      handleFirestoreError(e, OperationType.UPDATE, `${collectionName}/${id}`);
    }
  };

  const addItem = async (item: T) => {
    try {
      await setDoc(doc(db, collectionName, item.id), cleanUndefined(item));
    } catch (e) {
      handleFirestoreError(e, OperationType.CREATE, `${collectionName}/${item.id}`);
    }
  };

  const removeItem = async (id: string) => {
    try {
      await deleteDoc(doc(db, collectionName, id));
    } catch (e) {
      handleFirestoreError(e, OperationType.DELETE, `${collectionName}/${id}`);
    }
  };

  // We expose a synthetic "setCollection" that mimics React's setState 
  // but intelligently pushes changes to Firestore.
  // Warning: Doesn't handle deep array changes gracefully if done concurrently,
  // but perfectly fine for simple admin panels.
  const setCollectionSync = useCallback((action: T[] | ((prev: T[]) => T[])) => {
    setData((currentData) => {
      const newData = typeof action === 'function' ? action(currentData) : action;
      
      // Perform diffing to update Firestore
      const currentMap = new Map<string, T>(currentData.map(i => [i.id, i]));
      const newMap = new Map<string, T>(newData.map(i => [i.id, i]));

      newMap.forEach((newItem, id) => {
        if (!currentMap.has(id)) {
          // Added
          addItem(newItem);
        } else {
          // Check if changed
          const original = currentMap.get(id);
          if (JSON.stringify(original) !== JSON.stringify(newItem)) {
            // Modified
            updateItem(id, newItem);
          }
        }
      });

      currentMap.forEach((_, id) => {
        if (!newMap.has(id)) {
          // Deleted
          removeItem(id);
        }
      });

      return newData; // Optimistic update
    });
  }, [collectionName]);

  return [data, setCollectionSync, loading] as const;
}
