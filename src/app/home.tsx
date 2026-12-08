import { useEffect, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import BottomNav from '../components/BottomNav';
import DonutChart from '../components/DonutChart';
import FriendlyLogo from '../components/FriendlyLogo';
import Icon from '../components/Icon';
import MonthlyOverviewCard from '../components/MonthlyOverviewCard';
import TransactionRow from '../components/TransactionRow';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { useFinance } from '../context/FinanceContext';
import { getFirestoreErrorMessage } from '../lib/authErrors';
import { db } from '../lib/firebase';
import { formatShortDay, getMonthTotals } from '../utils/entries';
import {
  BudgetLevel,
  formatRupiah,
  formatSignedRupiah,
  getBudgetSummary,
  parseBudgetCap,
} from '../utils/budget';

const DEFAULT_CAP = 10000000;
const RECENT_COUNT = 3;

const RING_RADIUS = 48;

const LEVEL_STYLES: Record<
  BudgetLevel,
  { ring: string; pill: string; text: string; dot: string }
> = {
  ok: { ring: '#006c4a', pill: 'bg-secondary-container', text: 'text-on-secondary-container', dot: 'bg-secondary' },
  warning: { ring: '#f59e0b', pill: 'bg-amber-100', text: 'text-amber-900', dot: 'bg-amber-500' },
  over: { ring: '#ba1a1a', pill: 'bg-error-container', text: 'text-on-error-container', dot: 'bg-error' },
};

const QUICK_ACTIONS = [
  {
    icon: 'payments',
    iconColor: '#00714e',
    iconBg: 'bg-secondary-container',
    title: 'Expense & Income',
    subtitle: 'Track your spending & earnings',
    href: '/expense-income',
  },
  {
    icon: 'pie_chart',
    iconColor: '#F97316',
    iconBg: 'bg-orange-100',
    title: 'Category Spending',
    subtitle: 'Analyze your spendings by category',
    href: '/category-spending',
  },
  {
    icon: 'description',
    iconColor: '#004f34',
    iconBg: 'bg-surface-container',
    title: 'Debt Tracker',
    subtitle: 'Loans, Credits, Paylater',
    href: null,
  },
] as const;

export default function HomeScreen() {
  const { entries, getCategory, isLoaded } = useFinance();
  const { user, logOut } = useAuth();
  const userId = user?.uid ?? null;
  const totals = getMonthTotals(entries);
  const recent = entries.slice(0, RECENT_COUNT);
  const [cap, setCap] = useState(DEFAULT_CAP);
  const [modalVisible, setModalVisible] = useState(false);
  const [capInput, setCapInput] = useState('');
  const [capError, setCapError] = useState('');
  const [budgetError, setBudgetError] = useState('');

  useEffect(() => {
    if (userId === null) return;
    const unsubscribe = onSnapshot(
      doc(db, 'users', userId, 'settings', 'budget'),
      (snapshot) => {
        const stored = snapshot.data()?.cap;
        if (typeof stored === 'number' && Number.isSafeInteger(stored) && stored > 0) {
          setCap(stored);
        }
        setBudgetError('');
      },
      (error) => {
        console.log('Could not load budget cap:', error);
        setBudgetError(getFirestoreErrorMessage(error));
      },
    );
    return unsubscribe;
  }, [userId]);

  const summary = getBudgetSummary(totals.expenses, cap);
  const levelStyle = LEVEL_STYLES[summary.level];

  let pillLabel = 'On Track (≤75% used)';
  if (summary.level === 'warning') {
    pillLabel = `Approaching Limit (${summary.percent}%)`;
  } else if (summary.level === 'over') {
    pillLabel =
      summary.overBy > 0
        ? `Over Budget by ${formatRupiah(summary.overBy)}`
        : 'Budget Limit Reached (100%)';
  }

  function openModal() {
    setCapInput(String(cap));
    setCapError('');
    setModalVisible(true);
  }

  function closeModal() {
    setModalVisible(false);
  }

  async function handleSaveCap() {
    const parsed = parseBudgetCap(capInput);
    if (parsed === null) {
      setCapError('Enter a positive whole number, for example 10000000.');
      return;
    }
    setCap(parsed);
    setModalVisible(false);
    if (userId === null) return;
    setBudgetError('');
    try {
      await setDoc(doc(db, 'users', userId, 'settings', 'budget'), { cap: parsed }, { merge: true });
    } catch (error) {
      console.log('Could not save budget cap:', error);
      setBudgetError('Could not save your budget cap. Please try again.');
    }
  }

  return (
    <SafeAreaView className="flex-1 bg-surface">
      <View className="h-16 flex-row items-center justify-between bg-surface px-4">
        <View className="flex-row items-center gap-2">
          <FriendlyLogo size={32} />
          <View>
            <Text className="font-jakarta-semibold text-[18px] leading-[18px] tracking-tight text-primary">
              Friendly
            </Text>
            <Text className="mt-0.5 font-jakarta-bold text-[10px] leading-[10px] text-on-surface-variant">
              Home
            </Text>
          </View>
        </View>
        <View className="flex-row items-center gap-1">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Notifications"
            className="h-11 w-11 items-center justify-center rounded-full"
          >
            <Icon name="notifications" size={22} color="#404944" />
            <View className="absolute right-2.5 top-2.5 h-2 w-2 rounded-full border-2 border-surface bg-error" />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Log out"
            onPress={() => {
              logOut().catch((error) => console.log('Could not log out:', error));
            }}
            hitSlop={8}
            className="h-8 w-8 items-center justify-center rounded-full bg-primary active:bg-primary-container"
          >
            <Icon name="person" size={18} color="#ffffff" />
          </Pressable>
        </View>
      </View>

      <ScrollView className="flex-1" contentContainerClassName="gap-6 px-4 pb-8 pt-2">
        <MonthlyOverviewCard income={totals.income} expenses={totals.expenses} savings={totals.savings} />

        <View className="gap-4 rounded-[32px] bg-surface-container-lowest p-6 shadow-sm">
          <View className="flex-row items-center justify-between">
            <View>
              <Text className="font-jakarta-semibold text-[18px] leading-6 text-on-surface">Monthly Budget Cap</Text>
              <View className="mt-0.5 flex-row items-center gap-1.5">
                <Text className="font-sans text-[12px] text-on-surface-variant">Total Cap:</Text>
                <Text className="font-jakarta-bold text-[14px] text-primary">{formatRupiah(cap)}</Text>
              </View>
              {budgetError !== '' ? (
                <Text className="mt-1 font-sans text-[11px] text-error">{budgetError}</Text>
              ) : null}
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Edit monthly budget cap"
              onPress={openModal}
              className="flex-row items-center gap-1 rounded-full bg-surface-container-low px-3 py-1.5 active:bg-secondary-container"
            >
              <Icon name="edit" size={16} color="#003527" />
              <Text className="font-jakarta-semibold text-[10px] text-primary">Edit Cap</Text>
            </Pressable>
          </View>

          <View className="items-center py-1">
            <View className="h-44 w-44 items-center justify-center">
              <DonutChart
                size={176}
                viewBoxSize={120}
                radius={RING_RADIUS}
                strokeWidth={11}
                trackColor="#e5eeff"
                lineCap="round"
                segments={[{ value: summary.ringFill, color: levelStyle.ring }]}
              />
              <View className="absolute bottom-0 left-0 right-0 top-0 items-center justify-center px-6">
                <Text
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  className="font-jakarta-bold text-[30px] leading-[38px] text-primary"
                >
                  {`${summary.percent}%`}
                </Text>
                <Text className="mt-0.5 font-jakarta-semibold text-[10px] text-on-surface-variant">Budget Used</Text>
                <Text className="mt-0.5 font-jakarta-semibold text-[12px] text-secondary">{formatRupiah(totals.expenses)}</Text>
              </View>
            </View>

            <View
              accessibilityRole="text"
              className={`mt-2 flex-row items-center gap-1.5 rounded-full px-3 py-1 ${levelStyle.pill}`}
            >
              <View className={`h-2 w-2 rounded-full ${levelStyle.dot}`} />
              <Text className={`font-jakarta-semibold text-[12px] ${levelStyle.text}`}>{pillLabel}</Text>
            </View>
          </View>

          <View className="flex-row gap-2 rounded-2xl bg-surface-container-low p-2">
            <View className="flex-1 items-center">
              <Text className="font-jakarta-bold text-[10px] text-on-surface-variant">Budget Cap</Text>
              <Text numberOfLines={1} className="mt-0.5 font-jakarta-bold text-[12px] text-on-surface">
                {formatRupiah(cap)}
              </Text>
            </View>
            <View className="flex-1 items-center">
              <Text className="font-jakarta-bold text-[10px] text-on-surface-variant">Budget Used</Text>
              <Text numberOfLines={1} className="mt-0.5 font-jakarta-bold text-[12px] text-primary">
                {formatRupiah(totals.expenses)}
              </Text>
            </View>
            <View className="flex-1 items-center">
              <Text className="font-jakarta-bold text-[10px] text-on-surface-variant">Remaining</Text>
              <Text
                numberOfLines={1}
                className={`mt-0.5 font-jakarta-bold text-[12px] ${summary.remaining < 0 ? 'text-error' : 'text-secondary'}`}
              >
                {formatSignedRupiah(summary.remaining)}
              </Text>
            </View>
          </View>
        </View>

        <View className="gap-2">
          <Text className="px-1 font-jakarta-semibold text-[18px] leading-6 text-on-surface">Quick Actions</Text>
          {QUICK_ACTIONS.map((action) => (
            <Pressable
              key={action.title}
              accessibilityRole="button"
              onPress={action.href ? () => router.push(action.href) : undefined}
              className="flex-row items-center justify-between rounded-2xl bg-surface-container-lowest p-4 shadow-sm active:opacity-80"
            >
              <View className="min-w-0 flex-1 flex-row items-center gap-4">
                <View className={`h-12 w-12 items-center justify-center rounded-full ${action.iconBg}`}>
                  <Icon name={action.icon} size={24} color={action.iconColor} />
                </View>
                <View className="min-w-0 flex-1">
                  <Text numberOfLines={1} className="font-jakarta-semibold text-[18px] leading-6 text-on-surface">
                    {action.title}
                  </Text>
                  <Text numberOfLines={1} className="font-sans text-[12px] text-on-surface-variant">
                    {action.subtitle}
                  </Text>
                </View>
              </View>
              <View className="ml-2 h-8 w-8 items-center justify-center rounded-full bg-surface-container-low">
                <Icon name="chevron_right" size={18} color="#404944" />
              </View>
            </Pressable>
          ))}
        </View>

        <View className="gap-4 rounded-[32px] bg-surface-container-lowest p-6 shadow-sm">
          <View className="flex-row items-center justify-between">
            <View className="flex-row items-center gap-1.5">
              <Text className="font-jakarta-semibold text-[18px] leading-6 text-on-surface">Recent Activity</Text>
              <View className="h-5 w-5 items-center justify-center rounded-full bg-secondary-container">
                <Icon name="sentiment_satisfied" size={12} color="#006c4a" />
              </View>
            </View>
            <Pressable accessibilityRole="button">
              <Text className="font-jakarta-semibold text-[12px] text-secondary">See All</Text>
            </Pressable>
          </View>

          {recent.length > 0 ? (
            <View className="gap-2">
              {recent.map((item) => {
                const day = formatShortDay(item.date);
                const category = getCategory(item.categoryId)?.name;
                return (
                  <TransactionRow
                    key={item.id}
                    type={item.type}
                    title={item.title}
                    meta={category ? `${day} • ${category}` : day}
                    amount={item.amount}
                  />
                );
              })}
            </View>
          ) : isLoaded ? (
            <View className="items-center gap-1 rounded-2xl bg-surface-container-low px-4 py-6">
              <Icon name="receipt_long" size={28} color="#707974" />
              <Text className="mt-1 font-jakarta-semibold text-[14px] text-on-surface">No activity yet</Text>
              <Text className="text-center font-sans text-[12px] text-on-surface-variant">
                Entries you add on the Expense & Income page will show up here.
              </Text>
            </View>
          ) : null}
        </View>
      </ScrollView>

      <BottomNav />

      <Modal visible={modalVisible} transparent animationType="slide" onRequestClose={closeModal}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1 justify-end">
          <Pressable
            accessibilityLabel="Close dialog"
            onPress={closeModal}
            className="absolute bottom-0 left-0 right-0 top-0 bg-inverse-surface/40"
          />
          <View className="gap-4 rounded-t-[32px] bg-surface-container-lowest p-6 pb-8">
            <View className="flex-row items-center justify-between">
              <Text className="font-jakarta-semibold text-[18px] leading-6 text-on-surface">Adjust Budget Cap</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close"
                onPress={closeModal}
                className="h-8 w-8 items-center justify-center rounded-full bg-surface-container"
              >
                <Icon name="close" size={18} color="#404944" />
              </Pressable>
            </View>

            <Text className="font-sans text-[12px] leading-4 text-on-surface-variant">
              Set your monthly allowable budget. Friendly will calculate live status indicators accordingly.
            </Text>

            <View className="gap-1">
              <Text className="font-jakarta-bold text-[10px] uppercase tracking-wider text-on-surface-variant">
                Target Budget Cap (Rp)
              </Text>
              <View
                className={`flex-row items-center rounded-2xl bg-surface-container-low px-4 py-2.5 ${capError ? 'border border-error' : 'border border-transparent'}`}
              >
                <Text className="mr-1 font-jakarta-bold text-[20px] text-primary">Rp</Text>
                <TextInput
                  className="flex-1 p-0 font-jakarta-bold text-[20px] text-primary"
                  value={capInput}
                  onChangeText={(value) => {
                    setCapInput(value);
                    setCapError('');
                  }}
                  keyboardType="number-pad"
                  placeholder="10000000"
                  placeholderTextColor="#707974"
                  accessibilityLabel="Target budget cap in rupiah"
                  autoFocus
                />
              </View>
              {capError !== '' && (
                <Text accessibilityRole="alert" className="font-sans text-[12px] text-error">
                  {capError}
                </Text>
              )}
            </View>

            <View className="flex-row items-center gap-2 pt-2">
              <Pressable
                accessibilityRole="button"
                onPress={closeModal}
                className="flex-1 items-center rounded-full bg-surface-container py-2.5"
              >
                <Text className="font-jakarta-semibold text-[12px] text-on-surface">Cancel</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={handleSaveCap}
                className="flex-1 items-center rounded-full bg-primary py-2.5 active:bg-primary-container"
              >
                <Text className="font-jakarta-semibold text-[12px] text-on-primary">Apply Cap</Text>
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <StatusBar style="dark" />
    </SafeAreaView>
  );
}
