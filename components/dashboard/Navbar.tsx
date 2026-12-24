import { Megaphone, MessageSquareMore, Search } from "lucide-react";
import Link from "next/link";

import { UserMenu } from "@/components/dashboard/UserMenu";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { auth } from "@/auth";

const Navbar = async () => {
  const session = await auth();
  const user = session?.user;

  return (
    <div>
      <div className="flex items-center justify-between p-4 ">
        {/* SEARCH BAR */}
        <div className="hidden md:block  relative">
          <Search className="h-5 w-5 absolute top-2 left-2 " />
          <Input
            className="bg-transparent outline-none  pl-8 "
            placeholder="Search..."
          />
        </div>
        {/* PROFILE */}
        <div className="flex items-center gap-6 justify-end w-full ">
          <MessageSquareMore className="cursor-pointer" />
          <div className="relative ">
            <Megaphone className="cursor-pointer" />
            <span className="absolute -right-4 -top-4 h-6 w-6 bg-red-500  text-white font-bold  rounded-full flex items-center justify-center text-xs ">
              1
            </span>
          </div>

          {user ? (
            <UserMenu
              name={user.name ?? "User"}
              email={user.email ?? ""}
              role={user.role}
            />
          ) : (
            <Button asChild variant="outline" size="sm">
              <Link href="/sign-in">Sign in</Link>
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};

export default Navbar;
