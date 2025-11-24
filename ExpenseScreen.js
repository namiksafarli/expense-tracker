import React, { useEffect, useState } from 'react';
import {
  SafeAreaView,
  View,
  Text,
  TextInput,
  Button,
  TouchableOpacity,
  FlatList,
  StyleSheet,
} from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';

export default function ExpenseScreen() {
  const db = useSQLiteContext();

  // form inputs
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('');
  const [note, setNote] = useState('');

  // data
  const [allExpenses, setAllExpenses] = useState([]);
  const [visibleExpenses, setVisibleExpenses] = useState([]);

  // filter state: 'all' | 'week' | 'month'
  const [filterMode, setFilterMode] = useState('all');

  // ------- helper: filter logic -------

  const filterExpenses = (list, mode) => {
    if (mode === 'all') return list;

    const today = new Date();
    const todayMonth = today.getMonth();
    const todayYear = today.getFullYear();

    if (mode === 'month') {
      return list.filter((row) => {
        const d = new Date(row.date);
        return d.getFullYear() === todayYear && d.getMonth() === todayMonth;
      });
    }

    if (mode === 'week') {
      // find Monday of this week
      const tmp = new Date();
      const day = tmp.getDay(); // 0 (Sun) - 6 (Sat)
      const diff = tmp.getDate() - day + (day === 0 ? -6 : 1);
      const monday = new Date(tmp.setDate(diff));
      const end = today;

      return list.filter((row) => {
        const d = new Date(row.date);
        return d >= monday && d <= end;
      });
    }

    return list;
  };

  // ------- DB: load -------

  const loadExpenses = async () => {
    try {
      const rows = await db.getAllAsync(
        'SELECT * FROM expenses ORDER BY id DESC;'
      );
      setAllExpenses(rows);
      setVisibleExpenses(filterExpenses(rows, filterMode));
    } catch (err) {
      console.log('Error loading expenses:', err);
    }
  };

  // ------- DB: add -------

  const handleAdd = async () => {
    const amtNum = Number(amount);
    if (!amtNum || amtNum <= 0) {
      console.log('Invalid amount:', amount);
      return;
    }

    const cat = category.trim();
    const txt = note.trim();

    if (!cat) {
      console.log('Category is required');
      return;
    }

    const todayStr = new Date().toISOString().split('T')[0]; // YYYY-MM-DD

    try {
      await db.runAsync(
        'INSERT INTO expenses (amount, category, note, date) VALUES (?, ?, ?, ?);',
        [amtNum, cat, txt || null, todayStr]
      );

      setAmount('');
      setCategory('');
      setNote('');
      await loadExpenses();
    } catch (err) {
      console.log('Error inserting expense:', err);
    }
  };

  // ------- DB: delete -------

  const handleDelete = async (id) => {
    try {
      await db.runAsync('DELETE FROM expenses WHERE id = ?;', [id]);
      await loadExpenses();
    } catch (err) {
      console.log('Error deleting expense:', err);
    }
  };

  // ------- initial setup: drop + create table -------

  useEffect(() => {
    const setup = async () => {
      try {
        // clean old table to avoid schema mismatch
        await db.execAsync('DROP TABLE IF EXISTS expenses;');

        await db.execAsync(`
          CREATE TABLE IF NOT EXISTS expenses (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            amount REAL NOT NULL,
            category TEXT NOT NULL,
            note TEXT,
            date TEXT NOT NULL
          );
        `);

        await loadExpenses();
      } catch (err) {
        console.log('Error in setup:', err);
      }
    };

    setup();
  }, []);

  // ------- re-filter when filterMode or data changes -------

  useEffect(() => {
    setVisibleExpenses(filterExpenses(allExpenses, filterMode));
  }, [filterMode, allExpenses]);

  // ------- totals -------

  const total = visibleExpenses.reduce((sum, row) => sum + Number(row.amount || 0), 0);

  const byCategory = visibleExpenses.reduce((map, row) => {
    const key = row.category || 'Other';
    if (!map[key]) map[key] = 0;
    map[key] += Number(row.amount || 0);
    return map;
  }, {});

  // ------- render item -------

  const renderItem = ({ item }) => (
    <View style={styles.itemRow}>
      <View style={{ flex: 1 }}>
        <Text style={styles.itemAmount}>${Number(item.amount).toFixed(2)}</Text>
        <Text style={styles.itemCategory}>{item.category}</Text>
        <Text style={styles.itemDate}>{item.date}</Text>
        {item.note ? <Text style={styles.itemNote}>{item.note}</Text> : null}
      </View>

      <TouchableOpacity onPress={() => handleDelete(item.id)}>
        <Text style={styles.itemDelete}>✕</Text>
      </TouchableOpacity>
    </View>
  );

  // ------- UI -------

  return (
    <SafeAreaView style={styles.container}>
      <Text style={styles.title}>Student Expense Tracker</Text>

      {/* FILTERS */}
      <View style={styles.filterRow}>
        <TouchableOpacity
          style={[
            styles.filterButton,
            filterMode === 'all' && styles.filterButtonActive,
          ]}
          onPress={() => setFilterMode('all')}
        >
          <Text style={styles.filterText}>All</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.filterButton,
            filterMode === 'week' && styles.filterButtonActive,
          ]}
          onPress={() => setFilterMode('week')}
        >
          <Text style={styles.filterText}>This Week</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.filterButton,
            filterMode === 'month' && styles.filterButtonActive,
          ]}
          onPress={() => setFilterMode('month')}
        >
          <Text style={styles.filterText}>This Month</Text>
        </TouchableOpacity>
      </View>

      {/* TOTALS */}
      <Text style={styles.totalText}>
        Total ({filterMode}): ${total.toFixed(2)}
      </Text>

      <View style={styles.summaryBox}>
        <Text style={styles.summaryHeader}>By Category</Text>
        {Object.keys(byCategory).length === 0 ? (
          <Text style={styles.summaryEmpty}>No data for this filter</Text>
        ) : (
          Object.entries(byCategory).map(([cat, amt]) => (
            <Text key={cat} style={styles.summaryLine}>
              • {cat}: ${amt.toFixed(2)}
            </Text>
          ))
        )}
      </View>

      {/* FORM */}
      <View style={styles.form}>
        <TextInput
          style={styles.input}
          placeholder="Amount"
          placeholderTextColor="#9ca3af"
          keyboardType="numeric"
          value={amount}
          onChangeText={setAmount}
        />
        <TextInput
          style={styles.input}
          placeholder="Category"
          placeholderTextColor="#9ca3af"
          value={category}
          onChangeText={setCategory}
        />
        <TextInput
          style={styles.input}
          placeholder="Note (optional)"
          placeholderTextColor="#9ca3af"
          value={note}
          onChangeText={setNote}
        />
        <Button title="Add Expense" onPress={handleAdd} />
      </View>

      {/* LIST */}
      <FlatList
        data={visibleExpenses}
        keyExtractor={(item) => item.id.toString()}
        renderItem={renderItem}
        ListEmptyComponent={
          <Text style={styles.emptyText}>No expenses to show</Text>
        }
      />
    </SafeAreaView>
  );
}

// ------- styles -------

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 16,
    backgroundColor: '#020617',
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    color: '#f9fafb',
    marginBottom: 16,
    textAlign: 'center',
  },

  filterRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  filterButton: {
    flex: 1,
    paddingVertical: 8,
    marginHorizontal: 4,
    backgroundColor: '#1e293b',
    borderRadius: 8,
    alignItems: 'center',
  },
  filterButtonActive: {
    backgroundColor: '#4b5563',
  },
  filterText: {
    color: '#e5e7eb',
    fontSize: 13,
    fontWeight: '600',
  },

  totalText: {
    color: '#facc15',
    fontSize: 18,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 8,
  },

  summaryBox: {
    backgroundColor: '#0f172a',
    padding: 10,
    borderRadius: 8,
    marginBottom: 16,
  },
  summaryHeader: {
    color: '#f9fafb',
    fontSize: 16,
    marginBottom: 4,
    fontWeight: '600',
  },
  summaryLine: {
    color: '#e5e7eb',
    fontSize: 14,
  },
  summaryEmpty: {
    color: '#9ca3af',
    fontSize: 13,
    fontStyle: 'italic',
  },

  form: {
    marginBottom: 16,
    gap: 8,
  },
  input: {
    padding: 10,
    backgroundColor: '#020617',
    borderRadius: 8,
    borderColor: '#1f2937',
    borderWidth: 1,
    color: '#f9fafb',
  },

  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#020617',
    borderRadius: 8,
    padding: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#1f2937',
  },
  itemAmount: {
    color: '#fbbf24',
    fontSize: 18,
    fontWeight: '700',
  },
  itemCategory: {
    color: '#e5e7eb',
    fontSize: 14,
  },
  itemDate: {
    color: '#fde68a',
    fontSize: 12,
  },
  itemNote: {
    color: '#9ca3af',
    fontSize: 12,
  },
  itemDelete: {
    color: '#f97373',
    fontSize: 20,
    paddingLeft: 10,
  },

  emptyText: {
    color: '#9ca3af',
    textAlign: 'center',
    marginTop: 24,
  },
});