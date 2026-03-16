/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { 
  Search, 
  ShoppingCart, 
  User, 
  Truck, 
  Package, 
  Star, 
  ChevronRight, 
  Menu,
  Bell,
  HelpCircle,
  Globe,
  Facebook,
  Instagram,
  Twitter,
  Weight,
  Anchor,
  Box,
  ArrowRight,
  Filter,
  MessageSquare,
  Send,
  X
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { 
  signInWithPopup, 
  GoogleAuthProvider, 
  onAuthStateChanged, 
  signOut,
  type User as FirebaseUser
} from 'firebase/auth';
import { 
  collection, 
  query, 
  onSnapshot, 
  orderBy, 
  limit,
  addDoc,
  serverTimestamp,
  getDocs,
  where,
  updateDoc,
  doc,
  setDoc,
  deleteDoc
} from 'firebase/firestore';
import { auth, db } from './firebase';

// Utility for tailwind classes
function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// Types
interface Product {
  id: string;
  name: string;
  price: number;
  imageUrl: string;
  category: string;
  weight: number;
  isHeavy: boolean;
  rating: number;
  soldCount: number;
  description?: string;
  stock?: number;
  sellerId?: string;
}

interface CartItem extends Product {
  quantity: number;
}

interface Order {
  id: string;
  buyerId: string;
  sellerIds: string[];
  items: {
    productId: string;
    quantity: number;
    price: number;
    name: string;
    imageUrl: string;
  }[];
  totalAmount: number;
  shippingFee: number;
  status: 'pending' | 'processing' | 'shipping' | 'delivered' | 'cancelled';
  shippingAddress: string;
  createdAt: any;
}

interface Review {
  id: string;
  productId: string;
  userId: string;
  userName: string;
  rating: number;
  comment: string;
  createdAt: any;
}

interface Chat {
  id: string;
  participants: string[];
  lastMessage?: string;
  updatedAt: any;
  otherUser?: {
    displayName: string;
    photoURL: string;
    uid: string;
  };
}

interface Message {
  id: string;
  senderId: string;
  text: string;
  createdAt: any;
}

// Mock Data for initial display
const MOCK_PRODUCTS: Product[] = [
  {
    id: '1',
    name: 'Máy Giặt Cửa Ngang Inverter 10kg - Siêu Tải Trọng',
    price: 8500000,
    imageUrl: 'https://picsum.photos/seed/washingmachine/400/400',
    category: 'Điện Gia Dụng',
    weight: 75,
    isHeavy: true,
    rating: 4.8,
    soldCount: 1200,
    stock: 50,
    sellerId: 'seller1'
  },
  {
    id: '2',
    name: 'Tủ Lạnh Side by Side 600L - Vận Chuyển Chuyên Nghiệp',
    price: 25000000,
    imageUrl: 'https://picsum.photos/seed/fridge/400/400',
    category: 'Điện Gia Dụng',
    weight: 120,
    isHeavy: true,
    rating: 4.9,
    soldCount: 450,
    stock: 20,
    sellerId: 'seller1'
  },
  {
    id: '3',
    name: 'Bộ Tạ Tay Đa Năng 50kg - Giao Hàng Tận Nhà',
    price: 1500000,
    imageUrl: 'https://picsum.photos/seed/weights/400/400',
    category: 'Thể Thao',
    weight: 50,
    isHeavy: true,
    rating: 4.7,
    soldCount: 3200,
    stock: 100,
    sellerId: 'seller2'
  },
  {
    id: '4',
    name: 'Bàn Ăn Gỗ Tự Nhiên 6 Ghế - Đóng Gói Chắc Chắn',
    price: 12000000,
    imageUrl: 'https://picsum.photos/seed/table/400/400',
    category: 'Nội Thất',
    weight: 90,
    isHeavy: true,
    rating: 4.6,
    soldCount: 150,
    stock: 15,
    sellerId: 'seller2'
  },
  {
    id: '5',
    name: 'Máy Chạy Bộ Điện Cao Cấp - Tải Trọng 150kg',
    price: 18000000,
    imageUrl: 'https://picsum.photos/seed/treadmill/400/400',
    category: 'Thể Thao',
    weight: 85,
    isHeavy: true,
    rating: 4.9,
    soldCount: 800,
    stock: 30,
    sellerId: 'seller3'
  },
  {
    id: '6',
    name: 'Máy Nén Khí Công Nghiệp 100L',
    price: 5500000,
    imageUrl: 'https://picsum.photos/seed/compressor/400/400',
    category: 'Công Cụ',
    weight: 65,
    isHeavy: true,
    rating: 4.5,
    soldCount: 200,
    stock: 10,
    sellerId: 'seller3'
  }
];

const CATEGORIES = [
  { name: 'Điện Gia Dụng', icon: <Package className="w-6 h-6" /> },
  { name: 'Nội Thất', icon: <Box className="w-6 h-6" /> },
  { name: 'Thể Thao', icon: <Weight className="w-6 h-6" /> },
  { name: 'Công Cụ', icon: <Anchor className="w-6 h-6" /> },
  { name: 'Xây Dựng', icon: <Truck className="w-6 h-6" /> },
  { name: 'Ô Tô', icon: <ChevronRight className="w-6 h-6" /> },
];

export default function App() {
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [products, setProducts] = useState<Product[]>(MOCK_PRODUCTS);
  const [searchQuery, setSearchQuery] = useState('');
  const [cart, setCart] = useState<{product: Product, quantity: number}[]>([]);
  const [view, setView] = useState<'home' | 'cart' | 'seller' | 'detail' | 'orders'>('home');
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [isAddingProduct, setIsAddingProduct] = useState(false);
  const [userOrders, setUserOrders] = useState<any[]>([]);
  const [sellerOrders, setSellerOrders] = useState<any[]>([]);
  const [shippingAddress, setShippingAddress] = useState('');
  const [toast, setToast] = useState<{message: string, type: 'success' | 'error'} | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [priceRange, setPriceRange] = useState<{min: number, max: number}>({ min: 0, max: 100000000 });
  const [onlyHeavy, setOnlyHeavy] = useState(false);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [chats, setChats] = useState<Chat[]>([]);
  const [activeChat, setActiveChat] = useState<Chat | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  // New product form state
  const [newProduct, setNewProduct] = useState({
    name: '',
    price: 0,
    weight: 0,
    category: 'Điện Gia Dụng',
    description: '',
    stock: 0,
    imageUrl: 'https://picsum.photos/seed/newproduct/400/400'
  });

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser(u);
    });
    return () => unsubscribe();
  }, []);

  // Fetch user orders
  useEffect(() => {
    if (!user) {
      setUserOrders([]);
      setSellerOrders([]);
      return;
    }
    
    // Buyer orders
    const qBuyer = query(collection(db, 'orders'), where('buyerId', '==', user.uid), orderBy('createdAt', 'desc'), limit(20));
    const unsubBuyer = onSnapshot(qBuyer, (snapshot) => {
      setUserOrders(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });

    // Seller orders
    const qSeller = query(collection(db, 'orders'), where('sellerIds', 'array-contains', user.uid), orderBy('createdAt', 'desc'), limit(20));
    const unsubSeller = onSnapshot(qSeller, (snapshot) => {
      setSellerOrders(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });

    return () => {
      unsubBuyer();
      unsubSeller();
    };
  }, [user]);

  // Fetch reviews for selected product
  useEffect(() => {
    if (!selectedProduct) {
      setReviews([]);
      return;
    }
    const q = query(collection(db, 'reviews'), where('productId', '==', selectedProduct.id), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setReviews(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Review)));
    });
    return () => unsubscribe();
  }, [selectedProduct]);

  // Fetch user chats
  useEffect(() => {
    if (!user) {
      setChats([]);
      return;
    }
    const q = query(collection(db, 'chats'), where('participants', 'array-contains', user.uid), orderBy('updatedAt', 'desc'));
    const unsubscribe = onSnapshot(q, async (snapshot) => {
      const chatList = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Chat));
      
      // Fetch other user info for each chat
      const chatsWithUserInfo = await Promise.all(chatList.map(async (chat) => {
        const otherUserId = chat.participants.find(p => p !== user.uid);
        if (otherUserId) {
          const userDoc = await getDocs(query(collection(db, 'users'), where('uid', '==', otherUserId)));
          if (!userDoc.empty) {
            const userData = userDoc.docs[0].data();
            return { ...chat, otherUser: { displayName: userData.displayName, photoURL: userData.photoURL, uid: otherUserId } };
          }
        }
        return chat;
      }));
      
      setChats(chatsWithUserInfo);
    });
    return () => unsubscribe();
  }, [user]);

  // Fetch messages for active chat
  useEffect(() => {
    if (!activeChat) {
      setMessages([]);
      return;
    }
    const q = query(collection(db, 'chats', activeChat.id, 'messages'), orderBy('createdAt', 'asc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setMessages(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Message)));
    });
    return () => unsubscribe();
  }, [activeChat]);

  const submitReview = async () => {
    if (!user || !selectedProduct) return;
    if (!reviewComment.trim()) return showToast("Vui lòng nhập bình luận", "error");

    try {
      await addDoc(collection(db, 'reviews'), {
        productId: selectedProduct.id,
        userId: user.uid,
        userName: user.displayName,
        rating: reviewRating,
        comment: reviewComment,
        createdAt: serverTimestamp()
      });
      setReviewComment('');
      setReviewRating(5);
      showToast("Đã gửi đánh giá thành công!");
    } catch (error) {
      console.error("Error submitting review:", error);
      showToast("Lỗi khi gửi đánh giá", "error");
    }
  };

  const startChat = async (sellerId: string) => {
    if (!user) return handleLogin();
    if (user.uid === sellerId) return showToast("Bạn không thể chat với chính mình", "error");

    const chatId = user.uid < sellerId ? `${user.uid}_${sellerId}` : `${sellerId}_${user.uid}`;
    
    try {
      const chatRef = doc(db, 'chats', chatId);
      await setDoc(chatRef, {
        participants: [user.uid, sellerId],
        updatedAt: serverTimestamp()
      }, { merge: true });

      const chatDoc = await getDocs(query(collection(db, 'chats'), where('participants', 'array-contains', user.uid)));
      const existingChat = chatDoc.docs.find(d => d.id === chatId);
      
      if (existingChat) {
        const chatData = { id: existingChat.id, ...existingChat.data() } as Chat;
        setActiveChat(chatData);
        setIsChatOpen(true);
      }
    } catch (error) {
      console.error("Error starting chat:", error);
    }
  };

  const sendMessage = async (text: string) => {
    if (!user || !activeChat || !text.trim()) return;

    try {
      await addDoc(collection(db, 'chats', activeChat.id, 'messages'), {
        senderId: user.uid,
        text: text,
        createdAt: serverTimestamp()
      });

      await updateDoc(doc(db, 'chats', activeChat.id), {
        lastMessage: text,
        updatedAt: serverTimestamp()
      });
    } catch (error) {
      console.error("Error sending message:", error);
    }
  };

  const updateStock = async (productId: string, newStock: number) => {
    try {
      await updateDoc(doc(db, 'products', productId), { stock: newStock });
      showToast("Đã cập nhật số lượng tồn kho");
    } catch (error) {
      console.error("Error updating stock:", error);
      showToast("Lỗi khi cập nhật tồn kho", "error");
    }
  };

  useEffect(() => {
    const q = query(collection(db, 'products'), orderBy('createdAt', 'desc'), limit(50));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      if (!snapshot.empty) {
        const firestoreProducts = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        })) as Product[];
        setProducts([...firestoreProducts, ...MOCK_PRODUCTS.filter(mp => !firestoreProducts.find(fp => fp.id === mp.id))]);
      }
    });
    return () => unsubscribe();
  }, []);

  const handleLogin = async () => {
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provider);
    } catch (error) {
      console.error("Login failed:", error);
    }
  };

  const handleLogout = () => {
    signOut(auth);
    setView('home');
  };

  const addToCart = (product: Product) => {
    if (product.stock !== undefined && product.stock <= 0) {
      return showToast("Sản phẩm đã hết hàng!", "error");
    }
    setCart(prev => {
      const existing = prev.find(item => item.product.id === product.id);
      if (existing) {
        if (product.stock !== undefined && existing.quantity >= product.stock) {
          showToast("Không thể thêm quá số lượng tồn kho!", "error");
          return prev;
        }
        return prev.map(item => 
          item.product.id === product.id ? { ...item, quantity: item.quantity + 1 } : item
        );
      }
      return [...prev, { product, quantity: 1 }];
    });
  };

  const removeFromCart = (productId: string) => {
    setCart(prev => prev.filter(item => item.product.id !== productId));
  };

  const handleCheckout = async () => {
    if (!user) return handleLogin();
    if (cart.length === 0) return alert("Giỏ hàng trống!");
    if (!shippingAddress) return alert("Vui lòng nhập địa chỉ giao hàng!");

    try {
      const totalWeight = cart.reduce((acc, item) => acc + (item.product.weight * item.quantity), 0);
      const shippingFee = totalWeight * 5000; // 5000 VND per kg

      const sellerIds = Array.from(new Set(cart.map(item => item.product.sellerId)));

      await addDoc(collection(db, 'orders'), {
        buyerId: user.uid,
        sellerIds: sellerIds,
        items: cart.map(item => ({
          productId: item.product.id,
          name: item.product.name,
          quantity: item.quantity,
          price: item.product.price,
          sellerId: item.product.sellerId
        })),
        totalAmount: cartTotal + shippingFee,
        shippingFee: shippingFee,
        status: 'pending',
        shippingAddress: shippingAddress,
        createdAt: serverTimestamp()
      });

      // Update stock for each item
      for (const item of cart) {
        const productRef = doc(db, 'products', item.product.id);
        const currentStock = item.product.stock || 0;
        await updateDoc(productRef, { 
          stock: Math.max(0, currentStock - item.quantity),
          soldCount: (item.product.soldCount || 0) + item.quantity
        });
      }

      setCart([]);
      setShippingAddress('');
      setView('orders');
      showToast("Đặt hàng thành công!");
    } catch (error) {
      console.error("Checkout failed:", error);
      showToast("Lỗi khi đặt hàng.", "error");
    }
  };

  const handleAddProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return alert("Vui lòng đăng nhập!");
    
    try {
      await addDoc(collection(db, 'products'), {
        ...newProduct,
        sellerId: user.uid,
        isHeavy: newProduct.weight > 30,
        rating: 5.0,
        soldCount: 0,
        createdAt: serverTimestamp()
      });
      setIsAddingProduct(false);
      showToast("Đã đăng sản phẩm thành công!");
    } catch (error) {
      console.error("Error adding product:", error);
      showToast("Lỗi khi đăng sản phẩm.", "error");
    }
  };

  const updateOrderStatus = async (orderId: string, newStatus: string) => {
    try {
      const orderRef = doc(db, 'orders', orderId);
      await updateDoc(orderRef, { status: newStatus });
      showToast(`Đã cập nhật trạng thái đơn hàng thành ${newStatus}`);
    } catch (error) {
      console.error("Error updating order status:", error);
      showToast("Lỗi khi cập nhật trạng thái.", "error");
    }
  };

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(price);
  };

  const cartCount = cart.reduce((acc, item) => acc + item.quantity, 0);
  const cartTotal = cart.reduce((acc, item) => acc + (item.product.price * item.quantity), 0);
  const totalWeight = cart.reduce((acc, item) => acc + (item.product.weight * item.quantity), 0);
  const estimatedShipping = totalWeight * 5000;

  const filteredProducts = products.filter(product => {
    const matchesSearch = product.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         product.category.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = !selectedCategory || product.category === selectedCategory;
    const matchesPrice = product.price >= priceRange.min && product.price <= priceRange.max;
    const matchesHeavy = !onlyHeavy || product.isHeavy;
    
    return matchesSearch && matchesCategory && matchesPrice && matchesHeavy;
  });

  return (
    <div className="min-h-screen bg-[#f5f5f5] font-sans text-[#333]">
      {/* Top Bar */}
      <div className="bg-[#ee4d2d] text-white text-xs py-1 px-4 hidden md:block">
        <div className="max-w-7xl mx-auto flex justify-between items-center">
          <div className="flex gap-4">
            <span className="hover:opacity-80 cursor-pointer" onClick={() => setView('seller')}>Kênh Người Bán</span>
            <span className="hover:opacity-80 cursor-pointer">Trở thành Người bán HeavyLift</span>
            <span className="hover:opacity-80 cursor-pointer flex items-center gap-1">
              Tải ứng dụng <Box className="w-3 h-3" />
            </span>
            <span className="hover:opacity-80 cursor-pointer flex items-center gap-1">
              Kết nối <Facebook className="w-3 h-3" /> <Instagram className="w-3 h-3" />
            </span>
          </div>
          <div className="flex gap-4 items-center">
            <span className="flex items-center gap-1 hover:opacity-80 cursor-pointer" onClick={() => setIsChatOpen(true)}>
              <MessageSquare className="w-3 h-3" /> Chat
            </span>
            <span className="flex items-center gap-1 hover:opacity-80 cursor-pointer"><Bell className="w-3 h-3" /> Thông báo</span>
            <span className="flex items-center gap-1 hover:opacity-80 cursor-pointer"><HelpCircle className="w-3 h-3" /> Hỗ trợ</span>
            <span className="flex items-center gap-1 hover:opacity-80 cursor-pointer"><Globe className="w-3 h-3" /> Tiếng Việt</span>
            {user ? (
              <div className="flex items-center gap-2 group relative cursor-pointer">
                <img src={user.photoURL || ''} alt="avatar" className="w-5 h-5 rounded-full" />
                <span>{user.displayName}</span>
                <div className="absolute top-full right-0 mt-2 w-40 bg-white text-black shadow-lg rounded-sm hidden group-hover:block z-50">
                  <div className="p-2 hover:bg-gray-100" onClick={() => setView('home')}>Trang chủ</div>
                  <div className="p-2 hover:bg-gray-100" onClick={() => setView('orders')}>Đơn mua</div>
                  <div className="p-2 hover:bg-gray-100" onClick={() => setView('seller')}>Cửa hàng của tôi</div>
                  <div className="p-2 hover:bg-gray-100 border-t" onClick={handleLogout}>Đăng xuất</div>
                </div>
              </div>
            ) : (
              <div className="flex gap-2">
                <span className="font-bold cursor-pointer" onClick={handleLogin}>Đăng Ký</span>
                <span className="font-bold cursor-pointer" onClick={handleLogin}>Đăng Nhập</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Main Header */}
      <header className="bg-[#ee4d2d] sticky top-0 z-40 pb-4 md:pb-6 px-4 shadow-md">
        <div className="max-w-7xl mx-auto">
          <div className="flex items-center justify-between gap-4 md:gap-10 pt-4">
            {/* Logo */}
            <div className="flex items-center gap-2 cursor-pointer" onClick={() => setView('home')}>
              <div className="bg-white p-1 rounded-lg">
                <Truck className="w-8 h-8 text-[#ee4d2d]" />
              </div>
              <h1 className="text-2xl md:text-3xl font-bold text-white tracking-tight">HeavyLift</h1>
            </div>

            {/* Search Bar */}
            <div className="flex-1 relative">
              <div className="bg-white rounded-sm p-1 flex items-center shadow-sm">
                <input 
                  type="text" 
                  placeholder="HeavyLift: Vận chuyển hàng nặng, cồng kềnh siêu tốc..." 
                  className="flex-1 px-3 py-2 outline-none text-sm"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    if (view !== 'home') setView('home');
                  }}
                />
                <button className="bg-[#fb5533] text-white p-2 px-6 rounded-sm hover:bg-[#ee4d2d] transition-colors">
                  <Search className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Cart */}
            <div className="relative cursor-pointer group" onClick={() => setView('cart')}>
              <ShoppingCart className="w-8 h-8 text-white" />
              {cartCount > 0 && (
                <span className="absolute -top-2 -right-2 bg-white text-[#ee4d2d] text-[10px] font-bold px-1.5 py-0.5 rounded-full border border-[#ee4d2d]">
                  {cartCount}
                </span>
              )}
              {/* Cart Preview Hover */}
              <div className="absolute top-full right-0 mt-2 w-80 bg-white shadow-xl rounded-sm hidden group-hover:block z-50 p-4 border border-gray-100">
                <h3 className="text-gray-400 text-xs mb-3">Sản phẩm mới thêm</h3>
                {cart.length > 0 ? (
                  <>
                    <div className="max-h-60 overflow-y-auto">
                      {cart.slice(0, 5).map((item, idx) => (
                        <div key={idx} className="flex gap-2 mb-3">
                          <img src={item.product.imageUrl} alt="" className="w-10 h-10 object-cover border" />
                          <div className="flex-1">
                            <p className="text-xs line-clamp-1">{item.product.name}</p>
                            <p className="text-[#ee4d2d] text-xs">{formatPrice(item.product.price)}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                    <div className="flex justify-between items-center mt-4 pt-4 border-t">
                      <span className="text-xs text-gray-500">{cart.length} sản phẩm trong giỏ</span>
                      <button className="bg-[#ee4d2d] text-white text-xs py-2 px-4 rounded-sm">Xem Giỏ Hàng</button>
                    </div>
                  </>
                ) : (
                  <div className="py-8 text-center text-gray-400 text-xs">Chưa có sản phẩm</div>
                )}
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Dynamic Content */}
      <main className="max-w-7xl mx-auto px-4 py-6">
        <AnimatePresence mode="wait">
          {view === 'home' && (
            <motion.div 
              key="home"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              {/* Hero Banner */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2 h-[200px] md:h-[300px]">
                <div className="md:col-span-2 bg-blue-500 rounded-sm overflow-hidden relative group">
                  <img src="https://picsum.photos/seed/heavy-shipping/800/400" alt="Banner" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700" referrerPolicy="no-referrer" />
                  <div className="absolute inset-0 bg-gradient-to-r from-black/60 to-transparent flex flex-col justify-center p-8 text-white">
                    <h2 className="text-3xl font-bold mb-2">Vận Chuyển Hàng Nặng</h2>
                    <p className="text-lg opacity-90 mb-4">Giải pháp tối ưu cho hàng cồng kềnh & quá khổ</p>
                    <button className="bg-white text-[#ee4d2d] font-bold py-2 px-6 rounded-sm w-fit hover:bg-gray-100 transition-colors">Khám Phá Ngay</button>
                  </div>
                </div>
                <div className="hidden md:flex flex-col gap-2">
                  <div className="flex-1 bg-orange-400 rounded-sm overflow-hidden relative">
                    <img src="https://picsum.photos/seed/truck/400/200" alt="Promo" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                    <div className="absolute inset-0 bg-black/20 p-4 text-white font-bold">Giao Hàng 24h</div>
                  </div>
                  <div className="flex-1 bg-green-400 rounded-sm overflow-hidden relative">
                    <img src="https://picsum.photos/seed/warehouse/400/200" alt="Promo" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                    <div className="absolute inset-0 bg-black/20 p-4 text-white font-bold">Kho Bãi Hiện Đại</div>
                  </div>
                </div>
              </div>

              {/* Categories */}
              <section className="mt-8 bg-white p-4 rounded-sm shadow-sm">
                <h3 className="text-gray-500 uppercase text-sm font-medium mb-4">Danh Mục</h3>
                <div className="grid grid-cols-3 md:grid-cols-6 border-t border-l border-gray-100">
                  {CATEGORIES.map((cat, idx) => (
                    <div 
                      key={idx} 
                      className={clsx(
                        "flex flex-col items-center justify-center p-6 border-r border-b border-gray-100 hover:shadow-md transition-shadow cursor-pointer group",
                        selectedCategory === cat.name && "bg-orange-50"
                      )}
                      onClick={() => setSelectedCategory(selectedCategory === cat.name ? null : cat.name)}
                    >
                      <div className="p-3 rounded-full bg-gray-50 group-hover:bg-orange-50 transition-colors mb-2">
                        {React.cloneElement(cat.icon as React.ReactElement, { 
                          className: clsx("w-8 h-8 text-gray-600 group-hover:text-[#ee4d2d]", selectedCategory === cat.name && "text-[#ee4d2d]") 
                        })}
                      </div>
                      <span className={clsx("text-xs text-center group-hover:text-[#ee4d2d]", selectedCategory === cat.name && "text-[#ee4d2d] font-bold")}>{cat.name}</span>
                    </div>
                  ))}
                </div>
              </section>

              <div className="flex flex-col md:flex-row gap-6 mt-8">
                {/* Sidebar Filter */}
                <aside className="w-full md:w-60 shrink-0">
                  <div className="bg-white p-4 rounded-sm shadow-sm sticky top-24">
                    <h3 className="font-bold flex items-center gap-2 mb-4">
                      <Filter className="w-4 h-4" /> BỘ LỌC TÌM KIẾM
                    </h3>
                    
                    <div className="mb-6">
                      <h4 className="text-sm font-medium mb-3">Theo Danh Mục</h4>
                      <div className="space-y-2">
                        {CATEGORIES.map((cat, idx) => (
                          <label key={idx} className="flex items-center gap-2 text-sm cursor-pointer hover:text-[#ee4d2d]">
                            <input 
                              type="checkbox" 
                              checked={selectedCategory === cat.name}
                              onChange={() => setSelectedCategory(selectedCategory === cat.name ? null : cat.name)}
                              className="accent-[#ee4d2d]"
                            />
                            {cat.name}
                          </label>
                        ))}
                      </div>
                    </div>

                    <div className="mb-6 border-t pt-4">
                      <h4 className="text-sm font-medium mb-3">Khoảng Giá (VND)</h4>
                      <div className="flex items-center gap-2 mb-3">
                        <input 
                          type="number" 
                          placeholder="Từ" 
                          className="w-full border p-1 text-xs outline-none"
                          value={priceRange.min || ''}
                          onChange={(e) => setPriceRange({...priceRange, min: Number(e.target.value)})}
                        />
                        <span className="text-gray-400">-</span>
                        <input 
                          type="number" 
                          placeholder="Đến" 
                          className="w-full border p-1 text-xs outline-none"
                          value={priceRange.max || ''}
                          onChange={(e) => setPriceRange({...priceRange, max: Number(e.target.value)})}
                        />
                      </div>
                      <button 
                        onClick={() => showToast("Đã áp dụng bộ lọc giá")}
                        className="w-full bg-[#ee4d2d] text-white py-1 text-xs rounded-sm"
                      >
                        ÁP DỤNG
                      </button>
                    </div>

                    <div className="mb-6 border-t pt-4">
                      <h4 className="text-sm font-medium mb-3">Loại Hàng</h4>
                      <label className="flex items-center gap-2 text-sm cursor-pointer hover:text-[#ee4d2d]">
                        <input 
                          type="checkbox" 
                          checked={onlyHeavy}
                          onChange={() => setOnlyHeavy(!onlyHeavy)}
                          className="accent-[#ee4d2d]"
                        />
                        Hàng nặng cồng kềnh
                      </label>
                    </div>

                    <button 
                      onClick={() => {
                        setSelectedCategory(null);
                        setPriceRange({ min: 0, max: 100000000 });
                        setOnlyHeavy(false);
                        setSearchQuery('');
                      }}
                      className="w-full border border-gray-200 py-2 text-xs rounded-sm hover:bg-gray-50"
                    >
                      XÓA TẤT CẢ
                    </button>
                  </div>
                </aside>

                {/* Products Grid */}
                <section className="flex-1">
                  <div className="flex items-center justify-between mb-4 bg-white p-4 rounded-sm shadow-sm border-b border-[#ee4d2d]">
                    <div className="flex items-center gap-2">
                      <div className="bg-[#ee4d2d] p-1 rounded">
                        <Weight className="w-5 h-5 text-white" />
                      </div>
                      <h3 className="text-[#ee4d2d] font-bold uppercase">
                        {selectedCategory ? `Sản phẩm: ${selectedCategory}` : "Gợi Ý Hôm Nay"}
                      </h3>
                    </div>
                    <div className="text-xs text-gray-500">
                      Tìm thấy {filteredProducts.length} sản phẩm
                    </div>
                  </div>
                  
                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2">
                    {filteredProducts.map((product) => (
                    <motion.div 
                      key={product.id}
                      whileHover={{ y: -2 }}
                      className="bg-white rounded-sm shadow-sm hover:shadow-md transition-shadow cursor-pointer flex flex-col group overflow-hidden border border-transparent hover:border-[#ee4d2d]"
                      onClick={() => {
                        setSelectedProduct(product);
                        setView('detail');
                      }}
                    >
                      <div className="relative aspect-square overflow-hidden">
                        <img src={product.imageUrl} alt={product.name} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" referrerPolicy="no-referrer" />
                        {product.isHeavy && (
                          <div className="absolute top-0 left-0 bg-[#ee4d2d] text-white text-[10px] font-bold px-1.5 py-0.5 rounded-br-sm flex items-center gap-1">
                            <Truck className="w-3 h-3" /> Hàng Nặng
                          </div>
                        )}
                        {product.stock !== undefined && product.stock <= 0 && (
                          <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                            <span className="bg-white text-black text-[10px] font-bold px-3 py-1 rounded-sm">HẾT HÀNG</span>
                          </div>
                        )}
                        <div className="absolute bottom-0 right-0 bg-black/40 text-white text-[10px] px-1 py-0.5">{product.weight}kg</div>
                      </div>
                      <div className="p-2 flex flex-col flex-1">
                        <h4 className="text-xs line-clamp-2 mb-2 h-8 group-hover:text-[#ee4d2d] transition-colors">{product.name}</h4>
                        <div className="mt-auto">
                          <div className="flex items-center justify-between">
                            <span className="text-[#ee4d2d] text-sm font-medium">{formatPrice(product.price)}</span>
                            <span className="text-[10px] text-gray-400">Đã bán {product.soldCount > 1000 ? (product.soldCount/1000).toFixed(1) + 'k' : product.soldCount}</span>
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </div>
              </section>
            </div>
          </motion.div>
          )}

          {view === 'cart' && (
            <motion.div 
              key="cart"
              initial={{ x: 50, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: -50, opacity: 0 }}
              className="bg-white p-6 rounded-sm shadow-sm min-h-[400px]"
            >
              <h2 className="text-xl font-bold mb-6 flex items-center gap-2">
                <ShoppingCart className="w-6 h-6 text-[#ee4d2d]" /> Giỏ Hàng Của Bạn
              </h2>
              {cart.length > 0 ? (
                <div className="space-y-4">
                  <div className="hidden md:grid grid-cols-6 gap-4 text-sm text-gray-400 pb-2 border-b">
                    <div className="col-span-3">Sản phẩm</div>
                    <div>Đơn giá</div>
                    <div>Số lượng</div>
                    <div>Số tiền</div>
                  </div>
                  {cart.map((item, idx) => (
                    <div key={idx} className="grid grid-cols-1 md:grid-cols-6 gap-4 items-center py-4 border-b">
                      <div className="col-span-3 flex gap-4 items-center">
                        <img src={item.product.imageUrl} alt="" className="w-20 h-20 object-cover border" />
                        <div>
                          <p className="text-sm font-medium">{item.product.name}</p>
                          <p className="text-xs text-gray-400">Trọng lượng: {item.product.weight}kg</p>
                        </div>
                      </div>
                      <div className="text-sm">{formatPrice(item.product.price)}</div>
                      <div className="flex items-center gap-2">
                        <button className="border px-2 py-1">-</button>
                        <span>{item.quantity}</span>
                        <button className="border px-2 py-1">+</button>
                      </div>
                      <div className="text-[#ee4d2d] font-medium">{formatPrice(item.product.price * item.quantity)}</div>
                      <button onClick={() => removeFromCart(item.product.id)} className="text-xs text-gray-400 hover:text-[#ee4d2d]">Xóa</button>
                    </div>
                  ))}
                  
                  <div className="mt-8 bg-gray-50 p-6 rounded-sm">
                    <div className="mb-6">
                      <h3 className="font-bold mb-2">Địa chỉ giao hàng</h3>
                      <textarea 
                        className="w-full border p-3 outline-none focus:border-[#ee4d2d] text-sm"
                        placeholder="Nhập địa chỉ nhận hàng chi tiết..."
                        value={shippingAddress}
                        onChange={(e) => setShippingAddress(e.target.value)}
                      />
                    </div>
                    <div className="flex flex-col md:flex-row justify-between items-end md:items-center">
                      <div className="mb-4 md:mb-0 space-y-1 text-right md:text-left w-full md:w-auto">
                        <p className="text-sm text-gray-500">Tổng trọng lượng: <span className="font-bold text-black">{totalWeight} kg</span></p>
                        <p className="text-sm text-gray-500">Phí vận chuyển hàng nặng: <span className="font-bold text-black">{formatPrice(estimatedShipping)}</span></p>
                        <p className="text-lg font-bold">Tổng thanh toán: <span className="text-[#ee4d2d] text-2xl">{formatPrice(cartTotal + estimatedShipping)}</span></p>
                      </div>
                      <button 
                        onClick={handleCheckout}
                        className="bg-[#ee4d2d] text-white font-bold py-3 px-12 rounded-sm hover:opacity-90 w-full md:w-auto"
                      >
                        Mua Hàng
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-20 text-gray-400">
                  <ShoppingCart className="w-20 h-20 mb-4 opacity-10" />
                  <p>Giỏ hàng của bạn còn trống</p>
                  <button onClick={() => setView('home')} className="mt-4 text-[#ee4d2d] border border-[#ee4d2d] px-6 py-2 rounded-sm">Mua ngay</button>
                </div>
              )}
            </motion.div>
          )}

          {view === 'orders' && (
            <motion.div 
              key="orders"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="bg-white p-6 rounded-sm shadow-sm min-h-[400px]"
            >
              <h2 className="text-xl font-bold mb-6 flex items-center gap-2 border-b pb-4">
                <Package className="w-6 h-6 text-[#ee4d2d]" /> Đơn Mua Của Bạn
              </h2>
              {userOrders.length > 0 ? (
                <div className="space-y-6">
                  {userOrders.map((order, idx) => (
                    <div key={idx} className="border rounded-sm overflow-hidden">
                      <div className="bg-gray-50 p-3 flex justify-between items-center text-xs border-b">
                        <span className="text-gray-500">Mã đơn: {order.id.slice(0, 8).toUpperCase()}</span>
                        <span className="text-[#ee4d2d] font-bold uppercase">{order.status}</span>
                      </div>
                      <div className="p-4 space-y-4">
                        {order.items.map((item: any, i: number) => (
                          <div key={i} className="flex gap-4 items-center">
                            <div className="w-16 h-16 bg-gray-100 rounded-sm flex items-center justify-center">
                              <Box className="w-8 h-8 text-gray-300" />
                            </div>
                            <div className="flex-1">
                              <p className="text-sm font-medium">{item.name}</p>
                              <p className="text-xs text-gray-400">Số lượng: x{item.quantity}</p>
                            </div>
                            <div className="text-sm">{formatPrice(item.price)}</div>
                          </div>
                        ))}
                      </div>
                      <div className="bg-orange-50/30 p-4 flex flex-col md:flex-row justify-between items-end md:items-center border-t">
                        <div className="text-xs text-gray-500 mb-2 md:mb-0">
                          Địa chỉ: {order.shippingAddress}
                        </div>
                        <div className="flex gap-2">
                          <button 
                            onClick={() => {
                              if (order.items[0]?.sellerId) {
                                startChat(order.items[0].sellerId);
                              }
                            }}
                            className="text-xs border border-[#ee4d2d] text-[#ee4d2d] px-4 py-2 rounded-sm hover:bg-[#ffeee8]"
                          >
                            Liên hệ Người bán
                          </button>
                          <div className="text-right">
                            <span className="text-xs text-gray-500 mr-2">Thành tiền:</span>
                            <span className="text-[#ee4d2d] text-lg font-bold">{formatPrice(order.totalAmount)}</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-20 text-gray-400">
                  <Package className="w-20 h-20 mb-4 opacity-10" />
                  <p>Bạn chưa có đơn hàng nào</p>
                </div>
              )}
            </motion.div>
          )}

          {view === 'detail' && selectedProduct && (
            <motion.div 
              key="detail"
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="bg-white p-6 rounded-sm shadow-sm"
            >
              <button onClick={() => setView('home')} className="text-[#ee4d2d] text-sm mb-6 flex items-center gap-1">
                <ChevronRight className="w-4 h-4 rotate-180" /> Quay lại trang chủ
              </button>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
                <div className="space-y-4">
                  <img src={selectedProduct.imageUrl} alt="" className="w-full aspect-square object-cover border" />
                  <div className="grid grid-cols-4 gap-2">
                    {[1,2,3,4].map(i => <img key={i} src={`https://picsum.photos/seed/${selectedProduct.id}${i}/200/200`} className="w-full aspect-square object-cover border cursor-pointer hover:border-[#ee4d2d]" />)}
                  </div>
                </div>
                <div className="space-y-6">
                  <h2 className="text-2xl font-medium">{selectedProduct.name}</h2>
                  <div className="flex items-center gap-4 text-sm">
                    <div className="flex items-center text-[#ee4d2d] border-r pr-4">
                      <span className="underline mr-1 text-lg font-medium">
                        {reviews.length > 0 
                          ? (reviews.reduce((acc, r) => acc + r.rating, 0) / reviews.length).toFixed(1)
                          : selectedProduct.rating}
                      </span>
                      <div className="flex gap-0.5 ml-1">
                        {[1,2,3,4,5].map(star => (
                          <Star key={star} className={cn("w-3 h-3", star <= (reviews.length > 0 ? (reviews.reduce((acc, r) => acc + r.rating, 0) / reviews.length) : selectedProduct.rating) ? "fill-[#ee4d2d] text-[#ee4d2d]" : "text-gray-300")} />
                        ))}
                      </div>
                    </div>
                    <div className="border-r pr-4">
                      <span className="underline mr-1">{reviews.length}</span> Đánh giá
                    </div>
                    <div><span className="underline mr-1">{selectedProduct.soldCount}</span> Đã bán</div>
                  </div>
                  <div className="bg-gray-50 p-4 rounded-sm">
                    <span className="text-[#ee4d2d] text-3xl font-bold">{formatPrice(selectedProduct.price)}</span>
                  </div>
                  <div className="space-y-4 text-sm">
                    <div className="flex gap-10">
                      <span className="text-gray-400 w-24">Vận Chuyển</span>
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2">
                          <Truck className="w-5 h-5 text-green-600" />
                          <span>Vận chuyển hàng nặng chuyên biệt</span>
                        </div>
                        <p className="text-gray-500">Miễn phí vận chuyển cho đơn hàng trên 50tr</p>
                        <p className="text-gray-500">Phí vận chuyển: {formatPrice(selectedProduct.weight * 5000)} (Ước tính)</p>
                      </div>
                    </div>
                    <div className="flex gap-10">
                      <span className="text-gray-400 w-24">Trọng Lượng</span>
                      <span>{selectedProduct.weight} kg</span>
                    </div>
                  </div>
                  <div className="flex gap-4 pt-6">
                    <button 
                      onClick={() => {
                        addToCart(selectedProduct);
                        showToast("Đã thêm vào giỏ hàng!");
                      }}
                      disabled={selectedProduct.stock !== undefined && selectedProduct.stock <= 0}
                      className={cn(
                        "flex-1 border border-[#ee4d2d] text-[#ee4d2d] bg-[#ffeee8] py-3 font-medium rounded-sm flex items-center justify-center gap-2",
                        selectedProduct.stock !== undefined && selectedProduct.stock <= 0 && "opacity-50 cursor-not-allowed"
                      )}
                    >
                      <ShoppingCart className="w-5 h-5" /> Thêm Vào Giỏ Hàng
                    </button>
                    <button 
                      onClick={() => {
                        addToCart(selectedProduct);
                        setView('cart');
                      }}
                      disabled={selectedProduct.stock !== undefined && selectedProduct.stock <= 0}
                      className={cn(
                        "flex-1 bg-[#ee4d2d] text-white py-3 font-medium rounded-sm",
                        selectedProduct.stock !== undefined && selectedProduct.stock <= 0 && "opacity-50 cursor-not-allowed"
                      )}
                    >
                      Mua Ngay
                    </button>
                  </div>
                </div>
              </div>

              {/* Product Description & Seller Info */}
              <div className="mt-12 grid grid-cols-1 lg:grid-cols-4 gap-8">
                <div className="lg:col-span-3 space-y-8">
                  <section className="bg-gray-50 p-6 rounded-sm">
                    <h3 className="text-lg font-bold mb-4 uppercase text-gray-500 border-b pb-2">Mô tả sản phẩm</h3>
                    <p className="text-sm leading-relaxed whitespace-pre-wrap">{selectedProduct.description || "Chưa có mô tả cho sản phẩm này."}</p>
                  </section>
                </div>
                <div className="space-y-6">
                  <section className="border p-4 rounded-sm">
                    <div className="flex items-center gap-3 mb-4">
                      <div className="w-12 h-12 bg-gray-200 rounded-full flex items-center justify-center text-gray-500 font-bold">
                        {selectedProduct.sellerId?.charAt(0) || 'S'}
                      </div>
                      <div>
                        <p className="font-bold text-sm">Shop Người Bán</p>
                        <p className="text-[10px] text-gray-400">Online 5 phút trước</p>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-[10px] mb-4">
                      <div className="text-gray-500">Đánh giá: <span className="text-[#ee4d2d]">4.9k</span></div>
                      <div className="text-gray-500">Sản phẩm: <span className="text-[#ee4d2d]">120</span></div>
                      <div className="text-gray-500">Tỉ lệ phản hồi: <span className="text-[#ee4d2d]">98%</span></div>
                      <div className="text-gray-500">Tham gia: <span className="text-[#ee4d2d]">2 năm trước</span></div>
                    </div>
                    <div className="flex gap-2">
                      <button className="flex-1 border border-[#ee4d2d] text-[#ee4d2d] py-2 text-xs font-medium rounded-sm hover:bg-orange-50">Xem Shop</button>
                      <button 
                        onClick={() => startChat(selectedProduct.sellerId || '')}
                        className="flex-1 bg-[#ee4d2d] text-white py-2 text-xs font-medium rounded-sm hover:bg-[#fb5533]"
                      >
                        Chat Ngay
                      </button>
                    </div>
                  </section>
                </div>
              </div>

              {/* Reviews Section */}
              <div className="mt-12 bg-gray-50 p-6 rounded-sm">
                <h3 className="text-lg font-bold mb-6 uppercase text-gray-500 border-b pb-2">Đánh giá sản phẩm</h3>
                
                {/* Review Form */}
                {user && (
                  <div className="bg-white p-4 rounded-sm shadow-sm mb-8">
                    <p className="text-sm font-bold mb-2">Viết đánh giá của bạn</p>
                    <div className="flex gap-1 mb-4">
                      {[1,2,3,4,5].map(star => (
                        <Star 
                          key={star} 
                          className={cn("w-6 h-6 cursor-pointer", star <= reviewRating ? "fill-yellow-400 text-yellow-400" : "text-gray-300")}
                          onClick={() => setReviewRating(star)}
                        />
                      ))}
                    </div>
                    <textarea 
                      className="w-full border p-3 text-sm rounded-sm outline-none focus:border-[#ee4d2d]"
                      rows={3}
                      placeholder="Chia sẻ trải nghiệm của bạn về sản phẩm này..."
                      value={reviewComment}
                      onChange={(e) => setReviewComment(e.target.value)}
                    />
                    <button 
                      onClick={submitReview}
                      className="mt-2 bg-[#ee4d2d] text-white px-6 py-2 text-sm font-medium rounded-sm hover:bg-[#fb5533]"
                    >
                      Gửi đánh giá
                    </button>
                  </div>
                )}

                <div className="space-y-6">
                  {reviews.length > 0 ? reviews.map(review => (
                    <div key={review.id} className="flex gap-4 border-b pb-6">
                      <div className="w-10 h-10 bg-gray-200 rounded-full flex items-center justify-center text-gray-400 font-bold">
                        {review.userName?.charAt(0)}
                      </div>
                      <div className="flex-1">
                        <p className="text-xs font-bold">{review.userName}</p>
                        <div className="flex gap-0.5 my-1">
                          {[1,2,3,4,5].map(star => (
                            <Star key={star} className={cn("w-3 h-3", star <= reviewRating ? "fill-yellow-400 text-yellow-400" : "text-gray-200")} />
                          ))}
                        </div>
                        <p className="text-xs text-gray-400 mb-2">{review.createdAt?.toDate?.()?.toLocaleDateString() || "Vừa xong"}</p>
                        <p className="text-sm text-gray-700">{review.comment}</p>
                      </div>
                    </div>
                  )) : (
                    <p className="text-center text-gray-400 py-10">Chưa có đánh giá nào cho sản phẩm này.</p>
                  )}
                </div>
              </div>

              {/* Related Products */}
              <div className="mt-12">
                <h3 className="text-lg font-bold mb-4 uppercase text-gray-500 border-b pb-2">Sản phẩm tương tự</h3>
                <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-2">
                  {products.filter(p => p.category === selectedProduct.category && p.id !== selectedProduct.id).slice(0, 6).map((product) => (
                    <div 
                      key={product.id}
                      className="bg-white rounded-sm shadow-sm hover:shadow-md transition-shadow cursor-pointer flex flex-col group overflow-hidden border border-transparent hover:border-[#ee4d2d]"
                      onClick={() => {
                        setSelectedProduct(product);
                        window.scrollTo(0, 0);
                      }}
                    >
                      <div className="relative aspect-square overflow-hidden">
                        <img src={product.imageUrl} alt={product.name} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" referrerPolicy="no-referrer" />
                      </div>
                      <div className="p-2">
                        <h4 className="text-[10px] line-clamp-2 mb-1">{product.name}</h4>
                        <span className="text-[#ee4d2d] text-xs font-medium">{formatPrice(product.price)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </motion.div>
          )}

          {view === 'seller' && (
            <motion.div 
              key="seller"
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -20, opacity: 0 }}
              className="bg-gray-50 min-h-[600px] rounded-sm overflow-hidden"
            >
              {/* Seller Header */}
              <div className="bg-white p-6 border-b flex justify-between items-center">
                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 bg-[#ee4d2d] rounded-full flex items-center justify-center text-white text-2xl font-bold">
                    {user?.displayName?.charAt(0) || 'S'}
                  </div>
                  <div>
                    <h2 className="text-xl font-bold">{user?.displayName} - Seller Center</h2>
                    <p className="text-xs text-gray-400">Chào mừng bạn trở lại kênh người bán</p>
                  </div>
                </div>
                <button 
                  onClick={() => setIsAddingProduct(true)}
                  className="bg-[#ee4d2d] text-white px-6 py-2 rounded-sm flex items-center gap-2 hover:opacity-90"
                >
                  <Package className="w-5 h-5" /> Thêm Sản Phẩm Mới
                </button>
              </div>

              {/* Seller Content */}
              <div className="p-6">
                {isAddingProduct ? (
                  <div className="bg-white p-8 rounded-sm shadow-sm">
                    <button onClick={() => setIsAddingProduct(false)} className="text-gray-400 text-sm mb-6 flex items-center gap-1">
                      <ChevronRight className="w-4 h-4 rotate-180" /> Quay lại quản lý
                    </button>
                    <form onSubmit={handleAddProduct} className="max-w-2xl space-y-4 border p-6 rounded-sm">
                      <h3 className="font-bold text-lg mb-4">Thông Tin Sản Phẩm</h3>
                      <div>
                        <label className="block text-sm mb-1 text-gray-600">Tên sản phẩm</label>
                        <input 
                          required
                          type="text" 
                          className="w-full border p-2 outline-none focus:border-[#ee4d2d]"
                          value={newProduct.name}
                          onChange={e => setNewProduct({...newProduct, name: e.target.value})}
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="block text-sm mb-1 text-gray-600">Giá (VND)</label>
                          <input 
                            required
                            type="number" 
                            className="w-full border p-2 outline-none focus:border-[#ee4d2d]"
                            value={newProduct.price}
                            onChange={e => setNewProduct({...newProduct, price: Number(e.target.value)})}
                          />
                        </div>
                        <div>
                          <label className="block text-sm mb-1 text-gray-600">Trọng lượng (kg)</label>
                          <input 
                            required
                            type="number" 
                            className="w-full border p-2 outline-none focus:border-[#ee4d2d]"
                            value={newProduct.weight}
                            onChange={e => setNewProduct({...newProduct, weight: Number(e.target.value)})}
                          />
                        </div>
                        <div>
                          <label className="block text-sm mb-1 text-gray-600">Số lượng tồn kho</label>
                          <input 
                            required
                            type="number" 
                            className="w-full border p-2 outline-none focus:border-[#ee4d2d]"
                            value={newProduct.stock}
                            onChange={e => setNewProduct({...newProduct, stock: Number(e.target.value)})}
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block text-sm mb-1 text-gray-600">Danh mục</label>
                        <select 
                          className="w-full border p-2 outline-none focus:border-[#ee4d2d]"
                          value={newProduct.category}
                          onChange={e => setNewProduct({...newProduct, category: e.target.value})}
                        >
                          {CATEGORIES.map(c => <option key={c.name} value={c.name}>{c.name}</option>)}
                        </select>
                      </div>
                      <div>
                        <label className="block text-sm mb-1 text-gray-600">Mô tả sản phẩm</label>
                        <textarea 
                          className="w-full border p-2 outline-none focus:border-[#ee4d2d] h-32"
                          value={newProduct.description}
                          onChange={e => setNewProduct({...newProduct, description: e.target.value})}
                        />
                      </div>
                      <button type="submit" className="w-full bg-[#ee4d2d] text-white py-3 font-bold rounded-sm">Đăng Sản Phẩm</button>
                    </form>
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
                      <div className="bg-white p-4 rounded-sm shadow-sm border-l-4 border-blue-500">
                        <p className="text-xs text-gray-400 uppercase font-bold">Sản phẩm đang bán</p>
                        <p className="text-2xl font-bold mt-1">{products.filter(p => p.sellerId === user?.uid).length}</p>
                      </div>
                      <div className="bg-white p-4 rounded-sm shadow-sm border-l-4 border-orange-500">
                        <p className="text-xs text-gray-400 uppercase font-bold">Đơn hàng mới</p>
                        <p className="text-2xl font-bold mt-1">{sellerOrders.filter(o => o.status === 'pending').length}</p>
                      </div>
                      <div className="bg-white p-4 rounded-sm shadow-sm border-l-4 border-green-500">
                        <p className="text-xs text-gray-400 uppercase font-bold">Doanh thu tháng</p>
                        <p className="text-2xl font-bold mt-1">{formatPrice(sellerOrders.reduce((acc, o) => acc + o.totalAmount, 0))}</p>
                      </div>
                      <div className="bg-white p-4 rounded-sm shadow-sm border-l-4 border-purple-500">
                        <p className="text-xs text-gray-400 uppercase font-bold">Đánh giá Shop</p>
                        <p className="text-2xl font-bold mt-1">5.0 / 5.0</p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                      {/* Product List */}
                      <div className="lg:col-span-2 bg-white p-6 rounded-sm shadow-sm">
                        <h3 className="font-bold mb-4 flex items-center gap-2">
                          <Box className="w-5 h-5 text-blue-500" /> Danh sách sản phẩm
                        </h3>
                        <div className="space-y-4">
                          {products.filter(p => p.sellerId === user?.uid).map((product) => (
                            <div key={product.id} className="flex items-center gap-4 p-3 border rounded-sm hover:bg-gray-50">
                              <img src={product.imageUrl} alt="" className="w-12 h-12 object-cover rounded-sm" />
                              <div className="flex-1">
                                <p className="text-sm font-medium line-clamp-1">{product.name}</p>
                                <p className="text-xs text-[#ee4d2d]">{formatPrice(product.price)}</p>
                              </div>
                              <div className="text-right">
                                <p className="text-[10px] text-gray-400">Kho: {product.stock || 0}</p>
                                <p className="text-[10px] text-gray-400">Đã bán: {product.soldCount}</p>
                              </div>
                            </div>
                          ))}
                          {products.filter(p => p.sellerId === user?.uid).length === 0 && (
                            <p className="text-center text-gray-400 py-10">Bạn chưa có sản phẩm nào</p>
                          )}
                        </div>
                      </div>

                      {/* Recent Orders */}
                      <div className="bg-white p-6 rounded-sm shadow-sm">
                        <h3 className="font-bold mb-4 flex items-center gap-2">
                          <Package className="w-5 h-5 text-orange-500" /> Đơn hàng mới nhất
                        </h3>
                        <div className="space-y-4">
                          {sellerOrders.map((order, idx) => (
                            <div key={idx} className="p-3 border rounded-sm text-xs">
                              <div className="flex justify-between mb-2">
                                <span className="font-bold">#{order.id.slice(0, 8).toUpperCase()}</span>
                                <span className="text-[#ee4d2d]">{order.status}</span>
                              </div>
                              <div className="text-gray-500 mb-2">
                                {order.items.filter((i: any) => i.sellerId === user?.uid).map((i: any) => i.name).join(', ')}
                              </div>
                              <div className="flex justify-between items-center pt-2 border-t">
                                <div className="flex flex-col gap-1">
                                  <span>Tổng: {formatPrice(order.totalAmount)}</span>
                                  <span className="text-[10px] text-gray-400">Địa chỉ: {order.shippingAddress}</span>
                                </div>
                                <div className="flex flex-col gap-2 items-end">
                                  <select 
                                    className="p-1 border rounded-sm bg-gray-50 text-[10px]"
                                    value={order.status}
                                    onChange={(e) => updateOrderStatus(order.id, e.target.value)}
                                  >
                                    <option value="pending">Chờ xử lý</option>
                                    <option value="processing">Đang chuẩn bị</option>
                                    <option value="shipping">Đang giao</option>
                                    <option value="delivered">Đã giao</option>
                                    <option value="cancelled">Đã hủy</option>
                                  </select>
                                  <button className="text-blue-500 font-bold">Chi tiết</button>
                                </div>
                              </div>
                            </div>
                          ))}
                          {sellerOrders.length === 0 && (
                            <p className="text-center text-gray-400 py-10">Chưa có đơn hàng nào</p>
                          )}
                        </div>
                      </div>

                      {/* Inventory Management */}
                      <div className="mt-8 bg-white p-6 rounded-sm shadow-sm">
                        <h3 className="text-lg font-bold mb-4 border-b pb-2">Quản lý kho hàng</h3>
                        <div className="overflow-x-auto">
                          <table className="w-full text-sm">
                            <thead className="bg-gray-50 text-gray-500 uppercase text-[10px]">
                              <tr>
                                <th className="px-4 py-2 text-left">Sản phẩm</th>
                                <th className="px-4 py-2 text-center">Tồn kho</th>
                                <th className="px-4 py-2 text-center">Đã bán</th>
                                <th className="px-4 py-2 text-right">Thao tác</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y">
                              {products.filter(p => p.sellerId === user?.uid).map(product => (
                                <tr key={product.id}>
                                  <td className="px-4 py-3">
                                    <div className="flex items-center gap-2">
                                      <img src={product.imageUrl} className="w-8 h-8 object-cover rounded-sm" />
                                      <span className="font-medium truncate max-w-[200px]">{product.name}</span>
                                    </div>
                                  </td>
                                  <td className="px-4 py-3 text-center">
                                    <input 
                                      type="number" 
                                      className="w-16 border text-center p-1 rounded-sm"
                                      defaultValue={product.stock || 0}
                                      onBlur={(e) => updateStock(product.id, parseInt(e.target.value))}
                                    />
                                  </td>
                                  <td className="px-4 py-3 text-center text-gray-500">{product.soldCount || 0}</td>
                                  <td className="px-4 py-3 text-right">
                                    <button className="text-blue-600 hover:underline">Sửa</button>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    </div>
                  </>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Chat Widget */}
        <AnimatePresence>
          {isChatOpen && (
            <motion.div 
              initial={{ y: 100, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 100, opacity: 0 }}
              className="fixed bottom-0 right-4 md:right-10 w-[350px] md:w-[400px] bg-white shadow-2xl rounded-t-lg z-50 overflow-hidden border border-gray-200"
            >
              <div className="bg-[#ee4d2d] p-3 text-white flex justify-between items-center">
                <div className="flex items-center gap-2">
                  <MessageSquare className="w-5 h-5" />
                  <span className="font-bold text-sm">Chat với {activeChat?.otherUser?.displayName || "Người bán"}</span>
                </div>
                <button onClick={() => setIsChatOpen(false)}><X className="w-5 h-5" /></button>
              </div>
              
              <div className="flex h-[400px]">
                {/* Chat List Sidebar */}
                <div className="w-1/3 border-r overflow-y-auto hidden md:block">
                  {chats.map(chat => (
                    <div 
                      key={chat.id} 
                      onClick={() => setActiveChat(chat)}
                      className={cn("p-2 border-b cursor-pointer hover:bg-gray-50 flex items-center gap-2", activeChat?.id === chat.id && "bg-orange-50")}
                    >
                      <img src={chat.otherUser?.photoURL} className="w-8 h-8 rounded-full" />
                      <div className="flex-1 min-w-0">
                        <p className="text-[10px] font-bold truncate">{chat.otherUser?.displayName}</p>
                        <p className="text-[9px] text-gray-400 truncate">{chat.lastMessage}</p>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Message Area */}
                <div className="flex-1 flex flex-col bg-gray-50">
                  <div className="flex-1 overflow-y-auto p-4 space-y-3">
                    {messages.map(msg => (
                      <div key={msg.id} className={cn("flex", msg.senderId === user?.uid ? "justify-end" : "justify-start")}>
                        <div className={cn("max-w-[80%] p-2 rounded-lg text-xs", msg.senderId === user?.uid ? "bg-[#ee4d2d] text-white rounded-tr-none" : "bg-white text-gray-800 rounded-tl-none shadow-sm")}>
                          {msg.text}
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="p-3 bg-white border-t flex gap-2">
                    <input 
                      type="text" 
                      placeholder="Nhập tin nhắn..." 
                      className="flex-1 border rounded-full px-4 py-2 text-xs outline-none focus:border-[#ee4d2d]"
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          sendMessage(e.currentTarget.value);
                          e.currentTarget.value = '';
                        }
                      }}
                    />
                    <button className="bg-[#ee4d2d] text-white p-2 rounded-full">
                      <Send className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Floating Chat Button */}
        {!isChatOpen && user && (
          <button 
            onClick={() => setIsChatOpen(true)}
            className="fixed bottom-6 right-6 bg-[#ee4d2d] text-white p-4 rounded-full shadow-lg z-40 hover:scale-110 transition-transform flex items-center gap-2"
          >
            <MessageSquare className="w-6 h-6" />
            <span className="font-bold text-sm hidden md:inline">Chat</span>
          </button>
        )}
      </main>

      {/* Toast Notification */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ y: 100, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 100, opacity: 0 }}
            className={clsx(
              "fixed bottom-10 left-1/2 -translate-x-1/2 px-6 py-3 rounded-sm shadow-2xl z-[100] flex items-center gap-2 text-white font-medium",
              toast.type === 'success' ? "bg-green-600" : "bg-red-600"
            )}
          >
            {toast.type === 'success' ? <Package className="w-5 h-5" /> : <HelpCircle className="w-5 h-5" />}
            {toast.message}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Footer (Same as before) */}
      <footer className="bg-white border-t-4 border-[#ee4d2d] mt-12 pt-12 pb-8 px-4">
        {/* ... Footer Content ... */}
        <div className="max-w-7xl mx-auto grid grid-cols-2 md:grid-cols-5 gap-8">
          <div>
            <h5 className="text-xs font-bold uppercase mb-4">Chăm Sóc Khách Hàng</h5>
            <ul className="text-xs text-gray-500 space-y-2">
              <li className="hover:text-[#ee4d2d] cursor-pointer">Trung Tâm Trợ Giúp</li>
              <li className="hover:text-[#ee4d2d] cursor-pointer">HeavyLift Blog</li>
              <li className="hover:text-[#ee4d2d] cursor-pointer">Hướng Dẫn Mua Hàng</li>
              <li className="hover:text-[#ee4d2d] cursor-pointer">Thanh Toán</li>
            </ul>
          </div>
          <div>
            <h5 className="text-xs font-bold uppercase mb-4">Về HeavyLift</h5>
            <ul className="text-xs text-gray-500 space-y-2">
              <li className="hover:text-[#ee4d2d] cursor-pointer">Giới Thiệu</li>
              <li className="hover:text-[#ee4d2d] cursor-pointer">Tuyển Dụng</li>
              <li className="hover:text-[#ee4d2d] cursor-pointer">Chính Sách Bảo Mật</li>
              <li className="hover:text-[#ee4d2d] cursor-pointer">Điều Khoản</li>
            </ul>
          </div>
          <div>
            <h5 className="text-xs font-bold uppercase mb-4">Thanh Toán & Vận Chuyển</h5>
            <div className="grid grid-cols-3 gap-2">
              <div className="bg-gray-50 p-1 rounded border border-gray-100 h-8 flex items-center justify-center text-[8px] font-bold">VISA</div>
              <div className="bg-gray-50 p-1 rounded border border-gray-100 h-8 flex items-center justify-center text-[8px] font-bold">COD</div>
              <div className="bg-gray-50 p-1 rounded border border-gray-100 h-8 flex items-center justify-center text-[8px] font-bold">MOMO</div>
            </div>
            <h5 className="text-xs font-bold uppercase mt-6 mb-4">Đơn Vị Vận Chuyển</h5>
            <div className="grid grid-cols-3 gap-2">
              <div className="bg-gray-50 p-1 rounded border border-gray-100 h-8 flex items-center justify-center text-[8px] font-bold">HEAVY-EX</div>
              <div className="bg-gray-50 p-1 rounded border border-gray-100 h-8 flex items-center justify-center text-[8px] font-bold">CARGO-PRO</div>
            </div>
          </div>
          <div>
            <h5 className="text-xs font-bold uppercase mb-4">Theo Dõi Chúng Tôi</h5>
            <ul className="text-xs text-gray-500 space-y-2">
              <li className="flex items-center gap-2 hover:text-[#ee4d2d] cursor-pointer"><Facebook className="w-4 h-4" /> Facebook</li>
              <li className="flex items-center gap-2 hover:text-[#ee4d2d] cursor-pointer"><Instagram className="w-4 h-4" /> Instagram</li>
              <li className="flex items-center gap-2 hover:text-[#ee4d2d] cursor-pointer"><Twitter className="w-4 h-4" /> Twitter</li>
            </ul>
          </div>
          <div>
            <h5 className="text-xs font-bold uppercase mb-4">Tải Ứng Dụng</h5>
            <div className="flex gap-2">
              <div className="w-16 h-16 bg-gray-200 rounded-sm flex items-center justify-center text-[8px] text-gray-400">QR CODE</div>
              <div className="flex flex-col gap-2">
                <div className="bg-gray-800 text-white p-1 rounded text-[8px] flex items-center gap-1"><ArrowRight className="w-2 h-2" /> App Store</div>
                <div className="bg-gray-800 text-white p-1 rounded text-[8px] flex items-center gap-1"><ArrowRight className="w-2 h-2" /> Google Play</div>
              </div>
            </div>
          </div>
        </div>
        <div className="max-w-7xl mx-auto mt-12 pt-8 border-t border-gray-100 text-center text-xs text-gray-400">
          <p>© 2026 HeavyLift. Tất cả các quyền được bảo lưu.</p>
          <p className="mt-2">Địa chỉ: Tòa nhà Heavy, Quận 1, TP. Hồ Chí Minh. Tổng đài: 1900 xxxx</p>
        </div>
      </footer>
    </div>
  );
}
