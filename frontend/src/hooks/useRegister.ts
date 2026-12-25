import { useStore } from "./useStore";
import { useCart } from "./useCart";
import { useInventoryEditor } from "./useInventoryEditor";
import { useNavigation } from "./useNavigation";

export function useRegister() {
  const storeState = useStore();
  const cartState = useCart(storeState.setError);
  const editorState = useInventoryEditor();
  const navigationState = useNavigation(storeState.setPage);
  return { ...storeState, ...cartState, ...editorState, ...navigationState };
}
export type Register = ReturnType<typeof useRegister>;
