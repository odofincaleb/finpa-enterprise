export type RootStackParamList = {
  Home: undefined;
  Ledger: { editKind?: "sale" | "expense"; editId?: string } | undefined;
  Budget: undefined;
  Summary: undefined;
  Reports: undefined;
  QuickTips: undefined;
  AdminPins: undefined;
  Staff: undefined;
  Settings: undefined;
  ActivatePin: undefined;
  AddSale: undefined;
  AddExpense: undefined;
  Debtors: undefined;
  DebtorDetail: { id: string };
  Inventory: undefined;
  Branches: undefined;
};
