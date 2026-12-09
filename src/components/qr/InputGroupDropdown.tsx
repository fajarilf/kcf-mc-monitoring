import { ChevronDownIcon } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuTrigger } from "../ui/dropdown-menu";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "../ui/input-group";
import { useRef, useState } from "react";
import { Combobox, ComboboxContent, ComboboxEmpty, ComboboxInput, ComboboxItem, ComboboxList } from "../ui/combobox";
import { UserData } from "@/model/user-model";
import { useUsersHook } from "@/hooks/use-user-hook";
import { useDebouncedValue } from "@/hooks/use-debounce";
import { ProductData } from "@/model/product-model";
import { useProductHook } from "@/hooks/use-product";

type DropdownValue = {
    id: number,
    value: string,
    source: "product" | "operator" | "fixed",
    prefix?: string,
    content?: string,
}

type Props = {
    onValueChange: (v: string | undefined) => void
}

const values: DropdownValue[] = [
    { id: 1, value: "Work Name", source: "product" },
    { id: 2, value: "Operator", source: "operator", prefix: "-" },
    { id: 3, value: "Under Maintenance ON", source: "operator", prefix: "$" },
    { id: 4, value: "Under Maintenance OFF", source: "operator", prefix: "%" },
    { id: 5, value: "Preventive Maintenance ON", source: "fixed", content: "&PREVENTIVE" },
    { id: 6, value: "Preventive Maintenance OFF", source: "fixed", content: "*PREVENTIVE" },
];

const DEFAULT_TYPE = values[0];

export function InputGroupDropdown({ onValueChange }: Props) {
    const inputRef = useRef<HTMLInputElement>(null);
    const activeTypeIdRef = useRef(DEFAULT_TYPE.id);
    const [selectedType, setSelectedType] = useState<DropdownValue>(DEFAULT_TYPE);
    const [user, setUser] = useState<UserData | null>(null);
    const [product, setProduct] = useState<ProductData | null>(null);
    const [searchUser, setSearchUser] = useState<string>();
    const [searchProduct, setSearchProduct] = useState<string>();

    const isOperator = selectedType.source === "operator";
    const isWorkName = selectedType.source === "product";
    const isUnderMaintenance = selectedType.id === 3 || selectedType.id === 4;

    const debouncedSearchUser = useDebouncedValue(searchUser);
    const debouncedSearchProduct = useDebouncedValue(searchProduct);
    const { data: userData } = useUsersHook(
        { search: debouncedSearchUser, ...(isUnderMaintenance ? { paginate: false } : {}) },
        { enabled: isOperator },
    );
    const { data: productData } = useProductHook(
        { search: debouncedSearchProduct },
        { enabled: isWorkName },
    );

    const users = isUnderMaintenance
        ? userData?.data.filter((user) => user.role?.trim().toLowerCase() === "maintenance")
        : userData?.data;

    const handleTypeChange = (type: DropdownValue) => {
        activeTypeIdRef.current = type.id;
        setSelectedType(type);
        // Switching type clears any previously chosen operator/typed value so
        // the parent does not keep receiving a stale selection.
        setUser(null);
        setProduct(null);
        setSearchUser(undefined);
        setSearchProduct(undefined);
        onValueChange(type.content);
    };

    return (
        <InputGroup>
            {isOperator ? (
                <Combobox
                    items={users}
                    value={user}
                    onValueChange={(data) => {
                        if (activeTypeIdRef.current !== selectedType.id) return;
                        setUser(data);
                        onValueChange(data ? `${selectedType.prefix}${data.name}` : undefined);
                        if (data) setTimeout(() => inputRef.current?.blur(), 0);
                    }}
                    onInputValueChange={(value) => setSearchUser(value)}
                    itemToStringLabel={(item: UserData) => item.name}
                >
                    <ComboboxInput
                        ref={inputRef}
                        showTrigger={false}
                        className="rounded-sm border-none flex-1"
                        placeholder="Select an User"
                        onFocus={() => {
                            if (activeTypeIdRef.current !== selectedType.id) return;
                            if (user) {
                                setUser(null);
                                setSearchUser(undefined);
                                onValueChange(undefined);
                            }
                        }}
                    />
                    <ComboboxContent>
                        <ComboboxEmpty>No User Found</ComboboxEmpty>
                        <ComboboxList>
                        {(item: UserData) => (
                            <ComboboxItem key={item.id} value={item}>
                            { item.name }
                            </ComboboxItem>
                        )}
                        </ComboboxList>
                    </ComboboxContent>
                </Combobox>
            ) : isWorkName ? (
                <Combobox
                    items={productData?.data}
                    value={product}
                    onValueChange={(data) => {
                        if (activeTypeIdRef.current !== selectedType.id) return;
                        setProduct(data);
                        onValueChange(data ? `${data.partNo}: ${data.partName}` : undefined);
                        if (data) setTimeout(() => inputRef.current?.blur(), 0);
                    }}
                    onInputValueChange={(value) => setSearchProduct(value)}
                    itemToStringLabel={(item: ProductData) => `${item.partNo}: ${item.partName}`}
                >
                    <ComboboxInput
                        ref={inputRef}
                        showTrigger={false}
                        className="rounded-sm border-none flex-1"
                        placeholder="Select a Product"
                        onFocus={() => {
                            if (activeTypeIdRef.current !== selectedType.id) return;
                            if (product) {
                                setProduct(null);
                                setSearchProduct(undefined);
                                onValueChange(undefined);
                            }
                        }}
                    />
                    <ComboboxContent>
                        <ComboboxEmpty>No Product Found</ComboboxEmpty>
                        <ComboboxList>
                        {(item: ProductData) => (
                            <ComboboxItem key={item.id} value={item}>
                                <span className="text-lg w-36 shrink-0">{item.partNo}</span>
                                <span className="text-muted-foreground text-xs">{item.partName}</span>
                            </ComboboxItem>
                        )}
                        </ComboboxList>
                    </ComboboxContent>
                </Combobox>
            ) : (
                <InputGroupInput
                    readOnly
                    value={selectedType.content}
                    aria-label={`${selectedType.value} QR content`}
                />
            )}
            <InputGroupAddon align="inline-end">
                <DropdownMenu>
                    <DropdownMenuTrigger render={
                        <InputGroupButton variant="ghost" className="pr-1.5! text-xs">
                            {selectedType?.value || "Select type..."} <ChevronDownIcon className="size-3" />
                        </InputGroupButton>
                    }/>
                    <DropdownMenuContent align="end" className="[--radius:0.95rem]">
                        <DropdownMenuGroup>
                            {values.map((v) => (
                                <DropdownMenuItem
                                    key={v.id}
                                    onClick={() => handleTypeChange(v)}
                                >{v.value}</DropdownMenuItem>
                            ))}
                        </DropdownMenuGroup>
                    </DropdownMenuContent>
                </DropdownMenu>
            </InputGroupAddon>
        </InputGroup>
    )
}
