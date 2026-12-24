import "./index.css";

// Controlled component: selected checkboxes come from the parent (Jobs)
const EmploymentType = ({ selectedTypes, typeFilter }) => {
  return (
    <div className="container">
      <h3>Type of Employment</h3>

      <label className="option">
        <input
          type="checkbox"
          value="FULLTIME"
          checked={selectedTypes.includes("FULLTIME")}
          onChange={() => typeFilter("FULLTIME")}
        />
        Full Time
      </label>

      <label className="option">
        <input
          type="checkbox"
          value="PARTTIME"
          checked={selectedTypes.includes("PARTTIME")}
          onChange={() => typeFilter("PARTTIME")}
        />
        Part Time
      </label>

      <label className="option">
        <input
          type="checkbox"
          value="FREELANCE"
          checked={selectedTypes.includes("FREELANCE")}
          onChange={() => typeFilter("FREELANCE")}
        />
        Freelance
      </label>

      <label className="option">
        <input
          type="checkbox"
          value="INTERNSHIP"
          checked={selectedTypes.includes("INTERNSHIP")}
          onChange={() => typeFilter("INTERNSHIP")}
        />
        Internship
      </label>
    </div>
  );
};

export default EmploymentType;
