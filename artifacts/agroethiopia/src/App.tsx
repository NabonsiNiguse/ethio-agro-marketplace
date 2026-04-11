import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";

import Login from "@/pages/login";
import Register from "@/pages/register";
import Home from "@/pages/home";
import ProductDetail from "@/pages/product-detail";
import FarmerDashboard from "@/pages/farmer-dashboard";
import FarmerProductForm from "@/pages/farmer-product-form";
import FarmerOrders from "@/pages/farmer-orders";
import BuyerDashboard from "@/pages/buyer-dashboard";
import BuyerOrders from "@/pages/buyer-orders";
import OrderDetail from "@/pages/order-detail";
import TransporterDashboard from "@/pages/transporter-dashboard";
import AdminDeliveries from "@/pages/admin-deliveries";
import AdminDashboard from "@/pages/admin-dashboard";
import ChatList from "@/pages/chat-list";
import ChatDetail from "@/pages/chat-detail";

const queryClient = new QueryClient();

function Router() {
  return (
    <Switch>
      <Route path="/login" component={Login} />
      <Route path="/register" component={Register} />
      <Route path="/" component={Home} />
      <Route path="/products/:id" component={ProductDetail} />

      <Route path="/farmer/dashboard" component={FarmerDashboard} />
      <Route path="/farmer/products/new" component={FarmerProductForm} />
      <Route path="/farmer/products/:id/edit" component={FarmerProductForm} />
      <Route path="/farmer/orders" component={FarmerOrders} />

      <Route path="/buyer/dashboard" component={BuyerDashboard} />
      <Route path="/orders" component={BuyerOrders} />
      <Route path="/orders/:id" component={OrderDetail} />

      <Route path="/transporter/dashboard" component={TransporterDashboard} />

      <Route path="/admin/deliveries" component={AdminDeliveries} />
      <Route path="/admin/dashboard" component={AdminDashboard} />

      <Route path="/chat" component={ChatList} />
      <Route path="/chat/:id" component={ChatDetail} />

      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <Router />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
