import { motion } from 'framer-motion';

export const Greeting = () => {
  return (
    <div
      key="overview"
      className="max-w-3xl mx-auto px-8 flex flex-col justify-center mb-8"
    >
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 10 }}
        transition={{ delay: 0.5 }}
        className="text-2xl font-semibold bg-gradient-to-r from-green-800 to-lime-600 bg-clip-text text-transparent"
      >
        Welcome to Supabarn Sales Assistant
      </motion.div>
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 10 }}
        transition={{ delay: 0.6 }}
        className="text-xl text-muted-foreground mt-2"
      >
        Ask me about sales data, inventory levels, or store performance metrics.
      </motion.div>
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 10 }}
        transition={{ delay: 0.7 }}
        className="text-sm text-muted-foreground/70 mt-4"
      >
        💡 Try questions like "What were yesterday's total sales?" or "Show me top selling products"
      </motion.div>
    </div>
  );
};