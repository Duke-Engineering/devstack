import { Menu, MenuButton, MenuItem, MenuItems } from "@headlessui/react";
import { EllipsisVerticalIcon } from "@heroicons/react/20/solid";

interface ServiceItemProps {
  name: string;
  status: string;
  port: string;
  image: string;
}

export default function ServiceItem({
  name,
  status,
  port,
  image,
}: ServiceItemProps) {
  return (
    <li key={name} className="flex justify-between gap-x-6 py-5">
      <div className="flex min-w-0 gap-x-4">
        <div className="min-w-0 flex-auto">
          <p className="text-sm/6 font-semibold text-gray-900">
            {name.charAt(0).toUpperCase() + name.slice(1)}
          </p>
          <span className="mt-1 flex text-xs/5 text-gray-500">{port}</span>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-x-6">
        <div className="hidden sm:flex sm:flex-col sm:items-end">
          <p className="text-sm/6 text-gray-900">{image}</p>
          {status === "running" ? (
            <div className="mt-1 flex items-center gap-x-1.5">
              <div className="flex-none rounded-full bg-emerald-500/20 p-1">
                <div className="size-1.5 rounded-full bg-emerald-500" />
              </div>
              <p className="text-xs/5 text-gray-500">
                {status.charAt(0).toUpperCase() + status.slice(1)}
              </p>
            </div>
          ) : status === "stopped" ? (
            <div className="mt-1 flex items-center gap-x-1.5">
              <div className="flex-none rounded-full bg-red-500/20 p-1">
                <div className="size-1.5 rounded-full bg-red-500" />
              </div>
              <p className="text-xs/5 text-gray-500">
                {status.charAt(0).toUpperCase() + status.slice(1)}
              </p>
            </div>
          ) : (
            <div className="mt-1 flex items-center gap-x-1.5">
              <div className="flex-none rounded-full bg-gray-500/20 p-1">
                <div className="size-1.5 rounded-full bg-gray-500" />
              </div>
              <p className="text-xs/5 text-gray-500">
                {status.charAt(0).toUpperCase() + status.slice(1)}
              </p>
            </div>
          )}
        </div>
        <Menu as="div" className="relative flex-none">
          <MenuButton className="-m-2.5 block p-2.5 text-gray-500 hover:text-gray-900">
            <span className="sr-only">Open options</span>
            <EllipsisVerticalIcon aria-hidden="true" className="size-5" />
          </MenuButton>
          <MenuItems
            transition
            className="absolute right-0 z-10 mt-2 w-32 origin-top-right rounded-md bg-white py-2 shadow-lg ring-1 ring-gray-900/5 transition focus:outline-hidden data-closed:scale-95 data-closed:transform data-closed:opacity-0 data-enter:duration-100 data-enter:ease-out data-leave:duration-75 data-leave:ease-in"
          >
            <MenuItem>
              <a
                href="#"
                className="block px-3 py-1 text-sm/6 text-gray-900 data-focus:bg-gray-50 data-focus:outline-hidden"
              >
                Config<span className="sr-only">, {name}</span>
              </a>
            </MenuItem>
            <MenuItem>
              <a
                href="#"
                className="block px-3 py-1 text-sm/6 text-gray-900 data-focus:bg-gray-50 data-focus:outline-hidden"
              >
                Logs<span className="sr-only">, {name}</span>
              </a>
            </MenuItem>
          </MenuItems>
        </Menu>
      </div>
    </li>
  );
}
