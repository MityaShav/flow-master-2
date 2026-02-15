import { MainLayout } from "@/components/layout/MainLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { User, Bell, Shield, Users, Webhook, CreditCard, Trash2 } from "lucide-react";
import { motion } from "framer-motion";

const settingsSections = [
  { icon: User, label: "Profile", id: "profile" },
  { icon: Bell, label: "Notifications", id: "notifications" },
  { icon: Shield, label: "Security", id: "security" },
  { icon: Users, label: "Team", id: "team" },
  { icon: Webhook, label: "Integrations", id: "integrations" },
  { icon: CreditCard, label: "Billing", id: "billing" },
];

export default function Settings() {
  return (
    <MainLayout title="Settings" subtitle="Manage your account and preferences">
      <div className="flex flex-col lg:flex-row gap-6">
        {/* Sidebar */}
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          className="lg:w-64 flex-shrink-0"
        >
          <nav className="glass rounded-xl p-2 space-y-1">
            {settingsSections.map((section, index) => (
              <button
                key={section.id}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-left transition-all ${
                  index === 0
                    ? "bg-primary/10 text-primary"
                    : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                }`}
              >
                <section.icon className="w-5 h-5" />
                <span className="text-sm font-medium">{section.label}</span>
              </button>
            ))}
          </nav>
        </motion.div>

        {/* Content */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex-1 space-y-6"
        >
          {/* Profile Section */}
          <div className="glass rounded-xl p-6">
            <h3 className="font-semibold text-foreground mb-6">Profile Settings</h3>
            <div className="grid gap-6">
              <div className="flex items-center gap-6">
                <div className="w-20 h-20 rounded-full bg-gradient-primary flex items-center justify-center">
                  <User className="w-10 h-10 text-primary-foreground" />
                </div>
                <Button variant="outline">Change Avatar</Button>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="name">Full Name</Label>
                  <Input id="name" defaultValue="John Doe" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="email">Email</Label>
                  <Input id="email" type="email" defaultValue="john@example.com" />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="company">Company</Label>
                <Input id="company" defaultValue="Acme Inc" />
              </div>

              <Button className="w-fit">Save Changes</Button>
            </div>
          </div>

          {/* Notifications Section */}
          <div className="glass rounded-xl p-6">
            <h3 className="font-semibold text-foreground mb-6">Notifications</h3>
            <div className="space-y-4">
              {[
                { label: "Email notifications", description: "Receive updates via email", default: true },
                { label: "Push notifications", description: "Get notified in browser", default: true },
                { label: "Campaign reports", description: "Weekly campaign summaries", default: false },
                { label: "Security alerts", description: "Important security updates", default: true },
              ].map((item) => (
                <div key={item.label} className="flex items-center justify-between py-2">
                  <div>
                    <p className="font-medium text-foreground">{item.label}</p>
                    <p className="text-sm text-muted-foreground">{item.description}</p>
                  </div>
                  <Switch defaultChecked={item.default} />
                </div>
              ))}
            </div>
          </div>

          {/* Team Section */}
          <div className="glass rounded-xl p-6">
            <div className="flex items-center justify-between mb-6">
              <h3 className="font-semibold text-foreground">Team Members</h3>
              <Button size="sm">Invite Member</Button>
            </div>
            <div className="space-y-4">
              {[
                { name: "John Doe", email: "john@example.com", role: "Owner" },
                { name: "Jane Smith", email: "jane@example.com", role: "Admin" },
                { name: "Mike Johnson", email: "mike@example.com", role: "Editor" },
              ].map((member) => (
                <div key={member.email} className="flex items-center justify-between py-2">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-secondary flex items-center justify-center">
                      <User className="w-5 h-5 text-muted-foreground" />
                    </div>
                    <div>
                      <p className="font-medium text-foreground">{member.name}</p>
                      <p className="text-sm text-muted-foreground">{member.email}</p>
                    </div>
                  </div>
                  <Badge variant="secondary">{member.role}</Badge>
                </div>
              ))}
            </div>
          </div>

          {/* Danger Zone */}
          <div className="glass rounded-xl p-6 border-destructive/30">
            <h3 className="font-semibold text-destructive mb-4">Danger Zone</h3>
            <p className="text-sm text-muted-foreground mb-4">
              Once you delete your account, there is no going back. Please be certain.
            </p>
            <Button variant="destructive" className="gap-2">
              <Trash2 className="w-4 h-4" />
              Delete Account
            </Button>
          </div>
        </motion.div>
      </div>
    </MainLayout>
  );
}
