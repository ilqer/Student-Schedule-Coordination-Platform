function joinClasses(...classes) {
  return classes.filter(Boolean).join(' ');
}

const inputBaseClass =
  'w-full px-4 py-2.5 rounded-lg border border-[#CED4DA] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#2C2C2C] text-[#212529] dark:text-[#E0E0E0] focus:outline-none focus:ring-2 focus:ring-[#0D6EFD] dark:focus:ring-[#3B82F6] transition-colors';

export function PageSurface({ children, className = '' }) {
  return (
    <div
      className={joinClasses(
        'min-h-screen transition-colors duration-200 bg-[#F8F9FA] dark:bg-[#121212] text-[#212529] dark:text-[#E0E0E0] font-sans',
        className,
      )}
    >
      {children}
    </div>
  );
}

export function CenteredPage({ children, className = '' }) {
  return <div className={joinClasses('flex items-center justify-center min-h-screen p-4', className)}>{children}</div>;
}

export function AppCard({ children, className = '' }) {
  return (
    <div
      className={joinClasses(
        'w-full max-w-md bg-[#FFFFFF] dark:bg-[#1E1E1E] rounded-xl shadow-sm border border-[#CED4DA]/30 dark:border-[#333333]/30 p-8 transition-colors duration-200',
        className,
      )}
    >
      {children}
    </div>
  );
}

export function FormField({ label, htmlFor, children }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="block text-sm font-medium text-[#212529] dark:text-[#E0E0E0]">
        {label}
      </label>
      {children}
    </div>
  );
}

export function TextInput({ className = '', ...props }) {
  return <input className={joinClasses(inputBaseClass, className)} {...props} />;
}

export function PrimaryButton({ className = '', ...props }) {
  return (
    <button
      className={joinClasses(
        'w-full py-2.5 px-4 rounded-lg font-semibold text-white bg-[#0D6EFD] hover:bg-blue-600 dark:bg-[#3B82F6] dark:hover:bg-blue-500 transition-colors',
        className,
      )}
      {...props}
    />
  );
}

export function IconButton({ className = '', ...props }) {
  return (
    <button
      className={joinClasses(
        'p-2.5 rounded-full bg-[#FFFFFF] dark:bg-[#1E1E1E] border border-[#CED4DA] dark:border-[#333333] shadow-sm hover:opacity-80 transition-opacity flex items-center justify-center',
        className,
      )}
      {...props}
    />
  );
}

