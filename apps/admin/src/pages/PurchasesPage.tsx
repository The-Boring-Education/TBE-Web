import AccessHoldersTab from "@/components/purchases/AccessHoldersTab";
import PaymentsTab from "@/components/purchases/PaymentsTab";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const PurchasesPage = () => (
  <div className="space-y-6 p-6">
    <div>
      <h1 className="text-2xl font-bold text-gray-900">Purchases</h1>
      <p className="text-sm text-gray-500">
        DSA Yatra and On-Campus orders, and who has access.
      </p>
    </div>

    <Tabs defaultValue="payments">
      <TabsList>
        <TabsTrigger value="payments">Payments</TabsTrigger>
        <TabsTrigger value="access">Access holders</TabsTrigger>
      </TabsList>
      <TabsContent value="payments">
        <PaymentsTab />
      </TabsContent>
      <TabsContent value="access">
        <AccessHoldersTab />
      </TabsContent>
    </Tabs>
  </div>
);

export default PurchasesPage;
